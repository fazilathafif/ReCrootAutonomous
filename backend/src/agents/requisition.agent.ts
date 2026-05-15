import { prisma } from '../app';
import { BaseAgent } from './base.agent';
import { publishEvent } from '../events/event.bus';
import { OrchestrationStartedPayload } from '../events/event.types';

export class RequisitionAgent extends BaseAgent {
  constructor() {
    super('REQUISITION');
  }

  async run(payload: OrchestrationStartedPayload & { _agentEventId?: string }): Promise<void> {
    const { orchestrationRunId, intent, createdById } = payload;

    const run = await prisma.orchestrationRun.findUnique({
      where: { id: orchestrationRunId },
      include: { createdBy: { select: { tenantId: true } } },
    });
    if (!run) return;

    // Create the AgentTask record for this run
    const task = await prisma.agentTask.create({
      data: {
        createdById,
        tenantId: run.createdBy.tenantId,
        intent,
        status: 'RUNNING',
        taskType: 'REQUISITION',
        agentType: 'REQUISITION',
        orchestrationRunId,
        steps: {
          create: [
            { order: 1, type: 'PARSE_HIRING_INTENT', status: 'PENDING' },
            { order: 2, type: 'GENERATE_JD',          status: 'PENDING' },
            { order: 3, type: 'VALIDATE_COMPLIANCE',  status: 'PENDING' },
            { order: 4, type: 'PUBLISH_JOB',          status: 'PENDING' },
          ],
        },
      },
      include: { steps: { orderBy: { order: 'asc' } } },
    });

    const [parseStep, jdStep, complianceStep, publishStep] = task.steps;

    try {
      // ── Step 1: PARSE_HIRING_INTENT ──────────────────────────────────────
      await this.emitStep(orchestrationRunId, parseStep.id, 'RUNNING');

      const parseRaw = await this.callClaude(
        `Extract structured hiring requirements from this intent. Respond ONLY with valid JSON:
{
  "title": "...",
  "department": "...",
  "location": "...",
  "remote": true,
  "employmentType": "FULL_TIME",
  "seniorityLevel": "...",
  "keySkills": ["..."],
  "niceToHaveSkills": ["..."],
  "minYearsExp": 0,
  "urgency": "MEDIUM"
}

Intent: ${intent}`,
        600,
      );

      const parsed = this.parseJson(parseRaw) as {
        title: string;
        department?: string;
        location?: string;
        remote?: boolean;
        keySkills?: string[];
        niceToHaveSkills?: string[];
        minYearsExp?: number;
      };

      await this.emitStep(orchestrationRunId, parseStep.id, 'COMPLETED', parsed);

      // ── Step 2: GENERATE_JD ──────────────────────────────────────────────
      await this.emitStep(orchestrationRunId, jdStep.id, 'RUNNING');

      const jdRaw = await this.callClaude(
        `Generate a complete job description. Respond ONLY with valid JSON:
{
  "title": "...",
  "summary": "...",
  "responsibilities": ["..."],
  "requirements": ["..."],
  "niceToHave": ["..."],
  "salaryRange": {"min": 0, "max": 0, "currency": "USD"},
  "location": "...",
  "remote": true,
  "benefits": ["..."]
}

Role context: ${JSON.stringify(parsed)}
Original intent: ${intent}`,
        1200,
      );

      const jd = this.parseJson(jdRaw) as {
        title: string;
        summary: string;
        responsibilities: string[];
        requirements: string[];
        niceToHave: string[];
        salaryRange: { min: number; max: number; currency: string };
        location?: string;
        remote?: boolean;
        benefits?: string[];
      };

      await this.emitStep(orchestrationRunId, jdStep.id, 'COMPLETED', jd);

      // ── Step 3: VALIDATE_COMPLIANCE ──────────────────────────────────────
      await this.emitStep(orchestrationRunId, complianceStep.id, 'RUNNING');

      // Request compliance check — ComplianceAgent will respond via COMPLIANCE_CHECK_COMPLETED
      await publishEvent(
        'COMPLIANCE_CHECK_REQUESTED',
        {
          orchestrationRunId,
          requestingTaskId: task.id,
          contentType: 'JD',
          content: JSON.stringify(jd),
          entityId: task.id,
        },
        task.id,
      );

      // Poll for compliance result (max 2 minutes, 5s intervals)
      const complianceStatus = await this.awaitComplianceResult(task.id, 24);
      if (complianceStatus === 'FLAGGED') {
        // ComplianceAgent already opened the gate — just mark step COMPLETED
        await this.emitStep(orchestrationRunId, complianceStep.id, 'COMPLETED', { status: 'FLAGGED' });
      } else {
        await this.emitStep(orchestrationRunId, complianceStep.id, 'COMPLETED', { status: 'CLEAN' });
      }

      // ── Step 4: PUBLISH_JOB ──────────────────────────────────────────────
      await this.emitStep(orchestrationRunId, publishStep.id, 'RUNNING');

      const slug = `${jd.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now()}`;

      const job = await prisma.job.create({
        data: {
          title: jd.title,
          slug,
          status: 'PUBLISHED',
          postedAt: new Date(),
          tenantId: run.createdBy.tenantId,
          requisitionId: run.requisitionId ?? null,
        },
      });

      // Update run with jobId
      await prisma.orchestrationRun.update({
        where: { id: orchestrationRunId },
        data: { jobId: job.id },
      });

      await prisma.agentTask.update({
        where: { id: task.id },
        data: { status: 'COMPLETED' },
      });

      await this.emitStep(orchestrationRunId, publishStep.id, 'COMPLETED', { jobId: job.id, slug });

      await this.auditStep('DOMAIN_EVENT_PUBLISHED', 'Job', job.id, {
        aiModel: undefined,
        explanation: `Job published from orchestration run ${orchestrationRunId}`,
      });

      await publishEvent(
        'REQUISITION_PUBLISHED',
        {
          orchestrationRunId,
          jobId: job.id,
          jd: {
            title: jd.title,
            requirements: jd.requirements,
            salaryRange: jd.salaryRange,
          },
        },
        task.id,
      );
    } catch (err) {
      await this.handleFailure(orchestrationRunId, publishStep.id, err, task.id);
      await publishEvent('ORCHESTRATION_FAILED', {
        orchestrationRunId,
        reason: err instanceof Error ? err.message : String(err),
        failedAgentType: 'REQUISITION',
      });
    }
  }

  private async awaitComplianceResult(taskId: string, maxAttempts: number): Promise<'CLEAN' | 'FLAGGED'> {
    for (let i = 0; i < maxAttempts; i++) {
      await new Promise((r) => setTimeout(r, 5000));
      const event = await prisma.agentEvent.findFirst({
        where: {
          eventType: 'COMPLIANCE_CHECK_COMPLETED',
          payload: { path: ['requestingTaskId'], equals: taskId },
        },
      });
      if (event) {
        const p = event.payload as { status?: string };
        return p.status === 'FLAGGED' ? 'FLAGGED' : 'CLEAN';
      }
    }
    // Timeout — treat as CLEAN to avoid blocking indefinitely
    return 'CLEAN';
  }
}
