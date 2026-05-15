import { prisma } from '../app';
import { socketService } from '../services/socket.service';
import { auditLog } from '../middleware/audit.middleware';
import { publishEvent } from '../events/event.bus';
import {
  OrchestrationStartedPayload,
  RequisitionPublishedPayload,
  ApplicationsCreatedPayload,
  ShortlistReadyPayload,
  HiringDecisionApprovedPayload,
  CandidateAdvancedToOfferPayload,
  OfferAcceptedPayload,
  OnboardingCompletePayload,
  OrchestrationFailedPayload,
  ComplianceFlagRaisedPayload,
  ComplianceFlagResolvedPayload,
  MoreCandidatesRequestedPayload,
} from '../events/event.types';
import { OrchestrationRunStatus } from '@prisma/client';

// Lazy-import specialist agents to avoid circular deps at module load time
async function getRequisitionAgent() { return (await import('./requisition.agent')).RequisitionAgent; }
async function getSourcingAgent()     { return (await import('./sourcing.agent')).SourcingAgent; }
async function getScreeningAgent()    { return (await import('./screening.agent')).ScreeningAgent; }
async function getInterviewAgent()    { return (await import('./interview.agent')).InterviewAgent; }
async function getOfferAgent()        { return (await import('./offer.agent')).OfferAgent; }
async function getOnboardingAgent()   { return (await import('./onboarding.agent')).OnboardingAgent; }

type EventName =
  | 'ORCHESTRATION_STARTED'
  | 'REQUISITION_PUBLISHED'
  | 'APPLICATIONS_CREATED'
  | 'SHORTLIST_READY'
  | 'HIRING_DECISION_APPROVED'
  | 'HIRING_DECISION_REJECTED'
  | 'CANDIDATE_ADVANCED_TO_OFFER'
  | 'CANDIDATE_REJECTED'
  | 'OFFER_ACCEPTED'
  | 'OFFER_DECLINED'
  | 'OFFER_EXPIRED'
  | 'ONBOARDING_COMPLETE'
  | 'ORCHESTRATION_FAILED'
  | 'COMPLIANCE_FLAG_RAISED'
  | 'COMPLIANCE_FLAG_RESOLVED'
  | 'MORE_CANDIDATES_REQUESTED';

export class OrchestratorAgent {
  async handleEvent(event: EventName, payload: { orchestrationRunId: string; _agentEventId?: string }): Promise<void> {
    const runId = payload.orchestrationRunId;

    switch (event) {
      case 'ORCHESTRATION_STARTED': {
        await this.transitionPhase(runId, 'REQUISITION_PHASE');
        const RequisitionAgent = await getRequisitionAgent();
        void new RequisitionAgent().run(payload as unknown as OrchestrationStartedPayload).catch((e) =>
          console.error('[Orchestrator] RequisitionAgent failed:', e),
        );
        break;
      }

      case 'REQUISITION_PUBLISHED': {
        await this.transitionPhase(runId, 'SOURCING_PHASE');
        const SourcingAgent = await getSourcingAgent();
        void new SourcingAgent().run(payload as unknown as RequisitionPublishedPayload).catch((e) =>
          console.error('[Orchestrator] SourcingAgent failed:', e),
        );
        break;
      }

      case 'APPLICATIONS_CREATED': {
        await this.transitionPhase(runId, 'SCREENING_PHASE');
        const ScreeningAgent = await getScreeningAgent();
        void new ScreeningAgent().run(payload as unknown as ApplicationsCreatedPayload).catch((e) =>
          console.error('[Orchestrator] ScreeningAgent failed:', e),
        );
        break;
      }

      case 'SHORTLIST_READY': {
        const p = payload as unknown as ShortlistReadyPayload;
        await this.transitionPhase(runId, 'HUMAN_GATE_HIRING_DECISION');
        await this.openHiringDecisionGate(runId, p);
        break;
      }

      case 'HIRING_DECISION_APPROVED': {
        await this.transitionPhase(runId, 'INTERVIEW_PHASE');
        const InterviewAgent = await getInterviewAgent();
        void new InterviewAgent().run(payload as unknown as HiringDecisionApprovedPayload).catch((e) =>
          console.error('[Orchestrator] InterviewAgent failed:', e),
        );
        break;
      }

      case 'HIRING_DECISION_REJECTED': {
        await this.transitionPhase(runId, 'SOURCING_PHASE');
        // Re-trigger sourcing — recover jd from the stored REQUISITION_PUBLISHED event
        const reqEvent = await prisma.agentEvent.findFirst({
          where: { orchestrationRunId: runId, eventType: 'REQUISITION_PUBLISHED' },
          orderBy: { createdAt: 'desc' },
        });
        if (reqEvent) {
          const SourcingAgent = await getSourcingAgent();
          void new SourcingAgent().run(reqEvent.payload as never)
            .catch((e: unknown) => console.error('[Orchestrator] SourcingAgent (re-run) failed:', e));
        }
        break;
      }

      case 'CANDIDATE_ADVANCED_TO_OFFER': {
        await this.transitionPhase(runId, 'OFFER_PHASE');
        const OfferAgent = await getOfferAgent();
        void new OfferAgent().run(payload as unknown as CandidateAdvancedToOfferPayload).catch((e) =>
          console.error('[Orchestrator] OfferAgent failed:', e),
        );
        break;
      }

      case 'CANDIDATE_REJECTED':
        break;

      case 'OFFER_ACCEPTED': {
        await this.transitionPhase(runId, 'ONBOARDING_PHASE');
        const OnboardingAgent = await getOnboardingAgent();
        void new OnboardingAgent().run(payload as unknown as OfferAcceptedPayload).catch((e) =>
          console.error('[Orchestrator] OnboardingAgent failed:', e),
        );
        break;
      }

      case 'OFFER_DECLINED':
      case 'OFFER_EXPIRED': {
        // Pause the run so the HR Admin can pick the next candidate from the reserve pool
        const run = await prisma.orchestrationRun.findUnique({ where: { id: runId } });
        if (run && !['COMPLETED', 'FAILED', 'PAUSED'].includes(run.status)) {
          await prisma.orchestrationRun.update({
            where: { id: runId },
            data: {
              status: 'PAUSED',
              pausedReason: 'OFFER_DECLINED',
              metadata: {
                ...(run.metadata as object ?? {}),
                phaseBeforePause: run.status,
                awaitingNextCandidate: true,
              },
            },
          });
          socketService.broadcastPhaseChanged(runId, run.status, 'PAUSED');
          socketService.broadcastToRun(runId, 'agent:alert', {
            type: 'OFFER_DECLINED_PICK_NEXT',
            message: 'The offer was declined. Select the next candidate from the reserve pool or request additional sourcing.',
            timestamp: new Date().toISOString(),
          });
        }
        break;
      }

      case 'MORE_CANDIDATES_REQUESTED': {
        await this.transitionPhase(runId, 'SOURCING_PHASE');
        const reqEvent = await prisma.agentEvent.findFirst({
          where: { orchestrationRunId: runId, eventType: 'REQUISITION_PUBLISHED' },
          orderBy: { createdAt: 'desc' },
        });
        if (reqEvent) {
          const SourcingAgent = await getSourcingAgent();
          void new SourcingAgent().run(reqEvent.payload as never)
            .catch((e: unknown) => console.error('[Orchestrator] SourcingAgent (more candidates) failed:', e));
        } else {
          console.warn('[Orchestrator] MORE_CANDIDATES_REQUESTED: no REQUISITION_PUBLISHED event found for run', runId);
        }
        break;
      }

      case 'ONBOARDING_COMPLETE': {
        const p = payload as unknown as OnboardingCompletePayload;
        await this.completeRun(runId, p);
        break;
      }

      case 'ORCHESTRATION_FAILED': {
        const p = payload as unknown as OrchestrationFailedPayload;
        await this.failRun(runId, p.reason, p.failedAgentType);
        break;
      }

      case 'COMPLIANCE_FLAG_RAISED': {
        const p = payload as unknown as ComplianceFlagRaisedPayload;
        const run = await prisma.orchestrationRun.findUnique({ where: { id: runId } });
        if (run && run.status !== 'PAUSED') {
          await prisma.orchestrationRun.update({
            where: { id: runId },
            data: {
              status: 'PAUSED',
              pausedReason: `Compliance flag: ${p.flagType}`,
              metadata: { ...(run.metadata as object ?? {}), phaseBeforePause: run.status },
            },
          });
          socketService.broadcastComplianceFlag(runId, { gateId: p.gateId, flagType: p.flagType, severity: p.severity });
        }
        break;
      }

      case 'COMPLIANCE_FLAG_RESOLVED': {
        const p = payload as unknown as ComplianceFlagResolvedPayload;
        // Update gate record
        await prisma.humanGate.update({
          where: { id: p.gateId },
          data: {
            status: p.dismissed ? 'APPROVED' : 'REJECTED',
            actionedById: p.resolvedById,
            actionedAt: new Date(),
            actionNote: p.note ?? null,
          },
        }).catch(() => {/* gate may not exist */});
        socketService.broadcastToRun(runId, 'compliance:flag:resolved', {
          gateId: p.gateId,
          resolvedById: p.resolvedById,
          dismissed: p.dismissed,
          timestamp: new Date().toISOString(),
        });
        // Resume run — restore phase from metadata
        const run = await prisma.orchestrationRun.findUnique({ where: { id: runId } });
        if (run?.status === 'PAUSED') {
          const prevPhase = (run.metadata as { phaseBeforePause?: string } | null)?.phaseBeforePause
            ?? 'REQUISITION_PHASE';
          await prisma.orchestrationRun.update({
            where: { id: runId },
            data: { status: prevPhase as OrchestrationRunStatus, pausedReason: null },
          });
          socketService.broadcastPhaseChanged(runId, 'PAUSED', prevPhase);
        }
        break;
      }
    }
  }

  private async transitionPhase(runId: string, newStatus: OrchestrationRunStatus): Promise<void> {
    const run = await prisma.orchestrationRun.findUnique({ where: { id: runId } });
    if (!run) return;

    const old = run.status;

    if (newStatus === 'PAUSED') {
      await prisma.orchestrationRun.update({
        where: { id: runId },
        data: {
          status: newStatus,
          currentPhase: newStatus,
          metadata: { ...(run.metadata as object ?? {}), phaseBeforePause: old },
        },
      });
    } else {
      await prisma.orchestrationRun.update({
        where: { id: runId },
        data: { status: newStatus, currentPhase: newStatus },
      });
    }

    socketService.broadcastPhaseChanged(runId, old, newStatus);

    await auditLog('ORCHESTRATION_STARTED', 'OrchestrationRun', runId, {
      explanation: `Phase transition: ${old} → ${newStatus}`,
    });
  }

  private async openHiringDecisionGate(runId: string, p: ShortlistReadyPayload): Promise<void> {
    const timeoutAt = new Date(Date.now() + 72 * 60 * 60 * 1000);

    await this.transitionPhase(runId, 'HUMAN_GATE_HIRING_DECISION');

    const gate = await prisma.humanGate.create({
      data: {
        orchestrationRunId: runId,
        gateType: 'HIRING_DECISION',
        status: 'OPEN',
        timeoutAt,
        prePopulatedData: {
          jobId: p.jobId,
          rankedShortlist: p.rankedShortlist,
          salaryBenchmark: p.salaryBenchmark,
          applicationIds: p.rankedShortlist.map((r) => r.applicationId),
        },
      },
    });

    socketService.broadcastGateOpened(runId, {
      gateId: gate.id,
      gateType: 'HIRING_DECISION',
      prePopulatedData: gate.prePopulatedData,
      timeoutAt: timeoutAt.toISOString(),
    });

    await auditLog('HUMAN_GATE_OPENED', 'HumanGate', gate.id, {
      explanation: `HIRING_DECISION gate opened for run ${runId}`,
    });

    try {
      const { getBoss } = await import('../events/event.bus');
      await getBoss().sendAfter(
        'orchestration_gate_timeout',
        { gateId: gate.id, runId, gateType: 'HIRING_DECISION' },
        {},
        new Date(timeoutAt),
      );
    } catch {
      // non-fatal
    }
  }

  private async completeRun(runId: string, p: OnboardingCompletePayload): Promise<void> {
    const run = await prisma.orchestrationRun.findUnique({ where: { id: runId } });
    if (!run) return;

    // Reject any shortlisted candidates who were never advanced (still in SCREENING/APPLIED)
    // so the pipeline is clean and the run status is accurate.
    const hiringGate = await prisma.humanGate.findFirst({
      where: { orchestrationRunId: runId, gateType: 'HIRING_DECISION' },
      orderBy: { openedAt: 'desc' },
    });
    if (hiringGate) {
      const shortlistData = hiringGate.prePopulatedData as { rankedShortlist?: Array<{ applicationId: string }> };
      const allIds = (shortlistData.rankedShortlist ?? []).map((r) => r.applicationId).filter(Boolean);
      if (allIds.length > 0) {
        await prisma.application.updateMany({
          where: { id: { in: allIds }, status: { in: ['APPLIED', 'SCREENING'] } },
          data: { status: 'REJECTED' },
        });
      }
    }

    await prisma.orchestrationRun.update({
      where: { id: runId },
      data: { status: 'COMPLETED', completedAt: new Date() },
    });

    const durationMs = Date.now() - run.createdAt.getTime();
    const candidate = await prisma.candidate.findUnique({ where: { id: p.candidateId } });
    const candidateName = candidate ? `${candidate.firstName} ${candidate.lastName}` : 'Unknown';

    socketService.broadcastRunCompleted(runId, { jobTitle: run.intent, hiredCandidateName: candidateName, durationMs });

    await publishEvent('ORCHESTRATION_COMPLETED', {
      orchestrationRunId: runId,
      jobTitle: run.intent,
      hiredCandidateName: candidateName,
      durationMs,
    });

    await auditLog('ORCHESTRATION_COMPLETED', 'OrchestrationRun', runId, {
      explanation: `Run completed in ${Math.round(durationMs / 1000 / 60)} minutes`,
    });
  }

  private async failRun(runId: string, reason: string, failedAgentType?: string): Promise<void> {
    await prisma.orchestrationRun.update({
      where: { id: runId },
      data: { status: 'FAILED', failedAt: new Date() },
    });

    socketService.broadcastRunFailed(runId, { reason, failedAgentType });

    await auditLog('ORCHESTRATION_FAILED', 'OrchestrationRun', runId, {
      explanation: reason,
    });
  }
}
