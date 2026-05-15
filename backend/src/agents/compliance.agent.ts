import { prisma } from '../app';
import { BaseAgent } from './base.agent';
import {
  ComplianceCheckRequestedPayload,
  ComplianceFlagResolvedPayload,
} from '../events/event.types';
import { socketService } from '../services/socket.service';
import { publishEvent } from '../events/event.bus';

export class ComplianceAgent extends BaseAgent {
  constructor() {
    super('COMPLIANCE');
  }

  async run(payload: ComplianceCheckRequestedPayload & { _agentEventId?: string }): Promise<void> {
    const { orchestrationRunId, requestingTaskId, contentType, content, entityId } = payload;

    const run = await prisma.orchestrationRun.findUnique({
      where: { id: orchestrationRunId },
      include: { createdBy: { select: { tenantId: true } } },
    });
    if (!run) return;

    const task = await prisma.agentTask.create({
      data: {
        createdById: run.createdById,
        tenantId: run.createdBy.tenantId,
        intent: `Compliance check for ${contentType} entity ${entityId}`,
        status: 'RUNNING',
        taskType: 'COMPLIANCE',
        agentType: 'COMPLIANCE',
        orchestrationRunId,
        steps: {
          create: [
            { order: 1, type: 'ANALYSE_CONTENT',  status: 'PENDING' },
            { order: 2, type: 'EVALUATE_RESULT',  status: 'PENDING' },
          ],
        },
      },
      include: { steps: { orderBy: { order: 'asc' } } },
    });

    const [analyseStep, evaluateStep] = task.steps;

    try {
      // ── Step 1: ANALYSE_CONTENT ────────────────────────────────────────────
      await this.emitStep(orchestrationRunId, analyseStep.id, 'RUNNING');

      const analysisRaw = await this.callClaude(
        `You are a compliance analyst. Analyse this ${contentType} content for legal and ethical issues.
Check for: discriminatory language, pay equity violations, biased requirements, illegal constraints, AI authenticity concerns.

Content: ${content.slice(0, 2000)}

Respond ONLY with valid JSON:
{
  "status": "CLEAN",
  "flags": [],
  "summary": "..."
}
status: CLEAN | FLAGGED
flags (if FLAGGED): [{"flagType":"DISCRIMINATORY_LANGUAGE","severity":"HIGH","description":"...","excerpt":"..."}]
flagType options: DISCRIMINATORY_LANGUAGE | PAY_EQUITY_VIOLATION | AUTHENTICITY_HIGH_RISK | LEGAL_MINIMUM_WAGE | PROCESS_STALE`,
        800,
      );

      const analysis = this.parseJson(analysisRaw) as {
        status: 'CLEAN' | 'FLAGGED';
        flags: Array<{
          flagType: 'DISCRIMINATORY_LANGUAGE' | 'PAY_EQUITY_VIOLATION' | 'AUTHENTICITY_HIGH_RISK' | 'LEGAL_MINIMUM_WAGE' | 'PROCESS_STALE';
          severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
          description: string;
          excerpt?: string;
        }>;
        summary: string;
      };

      await this.emitStep(orchestrationRunId, analyseStep.id, 'COMPLETED', analysis);

      // ── Step 2: EVALUATE_RESULT ────────────────────────────────────────────
      await this.emitStep(orchestrationRunId, evaluateStep.id, 'RUNNING');

      if (analysis.status === 'CLEAN') {
        await prisma.agentTask.update({ where: { id: task.id }, data: { status: 'COMPLETED' } });
        await this.emitStep(orchestrationRunId, evaluateStep.id, 'COMPLETED', { status: 'CLEAN' });

        await publishEvent('COMPLIANCE_CHECK_COMPLETED', {
          orchestrationRunId,
          requestingTaskId,
          entityId,
          status: 'CLEAN',
        });
      } else {
        // Open a COMPLIANCE_FLAG HumanGate for each flag
        const primaryFlag = analysis.flags[0];
        const timeoutAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24h

        const gate = await prisma.humanGate.create({
          data: {
            orchestrationRunId,
            agentTaskId: task.id,
            gateType: 'COMPLIANCE_FLAG',
            status: 'OPEN',
            timeoutAt,
            prePopulatedData: {
              entityId,
              contentType,
              flags: analysis.flags,
              summary: analysis.summary,
            },
          },
        });

        await prisma.agentTask.update({ where: { id: task.id }, data: { status: 'COMPLETED' } });
        await this.emitStep(orchestrationRunId, evaluateStep.id, 'COMPLETED', {
          status: 'FLAGGED',
          gateId: gate.id,
        });

        await publishEvent('COMPLIANCE_FLAG_RAISED', {
          orchestrationRunId,
          gateId: gate.id,
          flagType: primaryFlag.flagType,
          severity: primaryFlag.severity,
          description: primaryFlag.description,
          excerpt: primaryFlag.excerpt,
          entityId,
        });

        socketService.broadcastComplianceFlag(orchestrationRunId, {
          gateId: gate.id,
          flagType: primaryFlag.flagType,
          severity: primaryFlag.severity,
          description: primaryFlag.description,
        });

        await publishEvent('COMPLIANCE_CHECK_COMPLETED', {
          orchestrationRunId,
          requestingTaskId,
          entityId,
          status: 'FLAGGED',
        });
      }
    } catch (err) {
      await this.handleFailure(orchestrationRunId, evaluateStep.id, err, task.id);
    }
  }

  async handleResolution(
    payload: ComplianceFlagResolvedPayload & { _agentEventId?: string },
  ): Promise<void> {
    const { orchestrationRunId, gateId, resolvedById, dismissed, note } = payload;

    await prisma.humanGate.update({
      where: { id: gateId },
      data: {
        status: dismissed ? 'APPROVED' : 'REJECTED',
        actionedById: resolvedById,
        actionedAt: new Date(),
        actionNote: note ?? null,
      },
    });

    socketService.broadcastToRun(orchestrationRunId, 'compliance:flag:resolved', {
      gateId,
      resolvedById,
      dismissed,
      timestamp: new Date().toISOString(),
    });
    socketService.broadcastGlobal('compliance:flag:resolved', {
      orchestrationRunId,
      gateId,
      resolvedById,
    });
  }

  async passiveScan(): Promise<void> {
    // Find active orchestration runs
    const activeRuns = await prisma.orchestrationRun.findMany({
      where: {
        status: {
          notIn: ['COMPLETED', 'FAILED', 'PAUSED'],
        },
      },
      select: { id: true, createdById: true, createdAt: true },
    });

    for (const run of activeRuns) {
      // Flag stale runs (> 30 days with no completion)
      const ageMs = Date.now() - run.createdAt.getTime();
      if (ageMs > 30 * 24 * 60 * 60 * 1000) {
        const existingFlag = await prisma.humanGate.findFirst({
          where: {
            orchestrationRunId: run.id,
            gateType: 'COMPLIANCE_FLAG',
            status: 'OPEN',
            prePopulatedData: { path: ['flags', '0', 'flagType'], equals: 'PROCESS_STALE' },
          },
        });
        if (!existingFlag) {
          await publishEvent('COMPLIANCE_CHECK_REQUESTED', {
            orchestrationRunId: run.id,
            requestingTaskId: 'PASSIVE_SCAN',
            contentType: 'JD',
            content: JSON.stringify({ reason: 'Process stale — run is over 30 days old' }),
            entityId: run.id,
          });
        }
      }

      // Check for high-risk authenticity scores not yet flagged
      const highRiskApps = await prisma.application.findMany({
        where: {
          job: {
            requisition: {
              orchestrationRuns: { some: { id: run.id } },
            },
          },
          authenticityScore: { lt: 30 },
          authenticityCheckedAt: { not: null },
        },
        select: { id: true, candidateId: true, authenticityScore: true },
      });

      for (const app of highRiskApps) {
        const alreadyFlagged = await prisma.humanGate.findFirst({
          where: {
            orchestrationRunId: run.id,
            prePopulatedData: { path: ['entityId'], equals: app.id },
          },
        });
        if (!alreadyFlagged) {
          await publishEvent('COMPLIANCE_CHECK_REQUESTED', {
            orchestrationRunId: run.id,
            requestingTaskId: 'PASSIVE_SCAN',
            contentType: 'JD',
            content: JSON.stringify({
              reason: 'High-risk authenticity',
              applicationId: app.id,
              score: app.authenticityScore,
            }),
            entityId: app.id,
          });
        }
      }
    }
  }
}
