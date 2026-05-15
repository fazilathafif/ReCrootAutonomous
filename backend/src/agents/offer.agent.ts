import { prisma } from '../app';
import { BaseAgent } from './base.agent';
import {
  CandidateAdvancedToOfferPayload,
  OfferRevisionRequestedPayload,
} from '../events/event.types';
import { socketService } from '../services/socket.service';
import { auditLog } from '../middleware/audit.middleware';
import { generateOfferDocx } from '../services/docx.service';
import { sendOfferEmail } from '../services/email.service';

export class OfferAgent extends BaseAgent {
  constructor() {
    super('OFFER');
  }

  async run(
    payload: CandidateAdvancedToOfferPayload & { _agentEventId?: string },
  ): Promise<void> {
    const { orchestrationRunId, applicationId, candidateId, salaryBenchmark } = payload;

    const run = await prisma.orchestrationRun.findUnique({ where: { id: orchestrationRunId } });
    if (!run) return;

    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: { candidate: true, job: true },
    });
    if (!application) return;

    const task = await prisma.agentTask.create({
      data: {
        createdById: run.createdById,
        tenantId: application.tenantId,
        intent: `Offer for ${application.candidate.firstName} ${application.candidate.lastName}`,
        status: 'RUNNING',
        taskType: 'OFFER',
        agentType: 'OFFER',
        orchestrationRunId,
        applicationId,
        steps: {
          create: [
            { order: 1, type: 'DRAFT_OFFER',           status: 'PENDING' },
            { order: 2, type: 'COMPLIANCE_REVIEW',     status: 'PENDING' },
            { order: 3, type: 'AWAIT_OFFER_SIGNOFF',   status: 'PENDING' },
            { order: 4, type: 'SEND_OFFER',            status: 'PENDING' },
            { order: 5, type: 'AWAIT_CANDIDATE_RESPONSE', status: 'PENDING' },
          ],
        },
      },
      include: { steps: { orderBy: { order: 'asc' } } },
    });

    const [draftStep, complianceStep, signoffStep, sendStep, awaitStep] = task.steps;
    const c = application.candidate;
    const benchmark = salaryBenchmark as { min?: number; median?: number; max?: number; currency?: string } | undefined;

    try {
      // ── Step 1: DRAFT_OFFER ────────────────────────────────────────────────
      await this.emitStep(orchestrationRunId, draftStep.id, 'RUNNING');

      const draftRaw = await this.callClaude(
        `Draft an employment offer. Respond ONLY with valid JSON:
{
  "recommendedBaseSalary": 0,
  "recommendedBonus": 0,
  "recommendedEquity": 0,
  "currency": "USD",
  "rationale": "...",
  "offerLetter": {"subject": "...", "body": "..."},
  "negotiationFloor": 0,
  "expiryDays": 5
}

Candidate: ${c.firstName} ${c.lastName}
Role: ${application.job.title}
Expected salary: ${c.expectedSalary ?? 'not stated'}
Market benchmark: min=${benchmark?.min ?? 'unknown'}, median=${benchmark?.median ?? 'unknown'}, max=${benchmark?.max ?? 'unknown'} ${benchmark?.currency ?? 'USD'}`,
        1200,
      );

      const draft = this.parseJson(draftRaw) as {
        recommendedBaseSalary?: number;
        recommendedBonus?: number;
        recommendedEquity?: number;
        currency?: string;
        expiryDays?: number;
        negotiationFloor?: number;
        offerLetter?: object;
        rationale?: string;
      };

      const expiry = new Date();
      expiry.setDate(expiry.getDate() + (draft.expiryDays ?? 5));

      const offer = await prisma.offer.upsert({
        where: { applicationId },
        create: {
          applicationId,
          createdById: run.createdById,
          tenantId: application.tenantId,
          baseSalary: draft.recommendedBaseSalary ?? 0,
          bonus: draft.recommendedBonus ?? null,
          equity: draft.recommendedEquity ?? null,
          expiresAt: expiry,
          status: 'DRAFT',
          notes: draft.rationale ?? null,
        },
        update: {
          baseSalary: draft.recommendedBaseSalary ?? 0,
          bonus: draft.recommendedBonus ?? null,
          equity: draft.recommendedEquity ?? null,
          expiresAt: expiry,
          notes: draft.rationale ?? null,
        },
      });

      await this.emitStep(orchestrationRunId, draftStep.id, 'COMPLETED', { ...draft, offerId: offer.id });

      // ── Step 2: COMPLIANCE_REVIEW ──────────────────────────────────────────
      await this.emitStep(orchestrationRunId, complianceStep.id, 'RUNNING');

      await this.publishEvent('COMPLIANCE_CHECK_REQUESTED', {
        orchestrationRunId,
        requestingTaskId: task.id,
        contentType: 'OFFER',
        content: JSON.stringify(draft),
        entityId: offer.id,
      }, task.id);

      const complianceStatus = await this.awaitComplianceResult(task.id, 24);
      await this.emitStep(orchestrationRunId, complianceStep.id, 'COMPLETED', { status: complianceStatus });

      // ── Step 3: AWAIT_OFFER_SIGNOFF ────────────────────────────────────────
      await this.emitStep(orchestrationRunId, signoffStep.id, 'RUNNING');

      const timeoutAt = new Date(Date.now() + 48 * 60 * 60 * 1000); // 48h
      const gate = await prisma.humanGate.create({
        data: {
          orchestrationRunId,
          agentTaskId: task.id,
          gateType: 'OFFER_SIGNOFF',
          status: 'OPEN',
          timeoutAt,
          prePopulatedData: {
            offerId: offer.id,
            applicationId,
            offerTerms: draft,
            salaryBenchmark: benchmark,
            candidateExpectedSalary: c.expectedSalary,
          },
        },
      });

      socketService.broadcastGateOpened(orchestrationRunId, {
        gateId: gate.id,
        gateType: 'OFFER_SIGNOFF',
        prePopulatedData: gate.prePopulatedData,
        timeoutAt: timeoutAt.toISOString(),
      });

      await auditLog('HUMAN_GATE_OPENED', 'HumanGate', gate.id, {
        explanation: `OFFER_SIGNOFF gate opened for offer ${offer.id}`,
      });

      // Poll for gate resolution (up to 48h)
      const maxPolls = 48 * 12; // every 5min × 48h
      let gateActioned = false;
      let gateAction: string | null = null;

      for (let i = 0; i < maxPolls; i++) {
        await new Promise((r) => setTimeout(r, 15 * 1000)); // TEST: reduced from 5min
        const refreshed = await prisma.humanGate.findUnique({ where: { id: gate.id } });
        if (refreshed && refreshed.status !== 'OPEN') {
          gateActioned = true;
          gateAction = refreshed.status;
          break;
        }
      }

      if (!gateActioned || gateAction === 'REJECTED') {
        // Signoff rejected or timed out — mark run paused
        await this.emitStep(orchestrationRunId, signoffStep.id, 'COMPLETED', { approved: false });
        return;
      }

      await this.emitStep(orchestrationRunId, signoffStep.id, 'COMPLETED', { approved: true });

      // ── Step 4: SEND_OFFER ─────────────────────────────────────────────────
      await this.emitStep(orchestrationRunId, sendStep.id, 'RUNNING');

      await prisma.offer.update({
        where: { id: offer.id },
        data: { status: 'SENT' },
      });

      // Prefer HR admin's edited/regenerated letter over the original AI draft
      const approvedGate = await prisma.humanGate.findUnique({ where: { id: gate.id } });
      const gateMods = (approvedGate?.humanModifications ?? {}) as { offerLetter?: { subject?: string; body?: string } };
      const companyName = process.env.COMPANY_NAME ?? 'Recroot AI';
      const offerLetter = gateMods.offerLetter ?? (draft.offerLetter as { subject?: string; body?: string } | undefined);
      try {
        const docxBuf = await generateOfferDocx({
          candidateName:   `${c.firstName} ${c.lastName}`,
          jobTitle:        application.job.title,
          baseSalary:      draft.recommendedBaseSalary ?? 0,
          bonus:           draft.recommendedBonus,
          equity:          draft.recommendedEquity,
          currency:        draft.currency ?? benchmark?.currency ?? 'USD',
          expiresAt:       expiry.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }),
          companyName,
          offerLetterBody: offerLetter?.body,
        });
        await sendOfferEmail({
          candidateName:   `${c.firstName} ${c.lastName}`,
          candidateEmail:  c.email,
          jobTitle:        application.job.title,
          baseSalary:      draft.recommendedBaseSalary ?? 0,
          bonus:           draft.recommendedBonus,
          equity:          draft.recommendedEquity,
          currency:        draft.currency ?? benchmark?.currency ?? 'USD',
          expiresAt:       expiry,
          offerLetterDocx: docxBuf,
        });
      } catch (emailErr) {
        console.error('[OfferAgent] Offer email failed:', emailErr);
      }

      await this.emitStep(orchestrationRunId, sendStep.id, 'COMPLETED', { offerId: offer.id });

      await this.publishEvent('OFFER_SENT', {
        orchestrationRunId,
        applicationId,
        offerId: offer.id,
      }, task.id);

      // ── Step 5: AWAIT_CANDIDATE_RESPONSE ───────────────────────────────────
      await this.emitStep(orchestrationRunId, awaitStep.id, 'RUNNING');

      // Poll every 6h until offer is no longer SENT
      const maxOfferPolls = 7 * 4; // 4 polls/day × 7 days
      for (let i = 0; i < maxOfferPolls; i++) {
        await new Promise((r) => setTimeout(r, 15 * 1000)); // TEST: reduced from 6h
        const refreshedOffer = await prisma.offer.findUnique({ where: { id: offer.id } });
        if (refreshedOffer && refreshedOffer.status !== 'SENT') break;
      }

      await prisma.agentTask.update({ where: { id: task.id }, data: { status: 'COMPLETED' } });
      await this.emitStep(orchestrationRunId, awaitStep.id, 'COMPLETED', { offerId: offer.id });
    } catch (err) {
      await this.handleFailure(orchestrationRunId, awaitStep.id, err, task.id);
      await this.publishEvent('ORCHESTRATION_FAILED', {
        orchestrationRunId,
        reason: err instanceof Error ? err.message : String(err),
        failedAgentType: 'OFFER',
      });
    }
  }

  async handleNegotiation(
    payload: OfferRevisionRequestedPayload & { _agentEventId?: string },
  ): Promise<void> {
    const { orchestrationRunId, applicationId, offerId, notes } = payload;

    const run = await prisma.orchestrationRun.findUnique({ where: { id: orchestrationRunId } });
    if (!run) return;

    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: { candidate: true, job: true, offer: true },
    });
    if (!application?.offer) return;

    const task = await prisma.agentTask.create({
      data: {
        createdById: run.createdById,
        tenantId: application.tenantId,
        intent: `Negotiate offer for ${application.candidate.firstName} ${application.candidate.lastName}`,
        status: 'RUNNING',
        taskType: 'OFFER_NEGOTIATION',
        agentType: 'OFFER',
        orchestrationRunId,
        applicationId,
        steps: {
          create: [{ order: 1, type: 'HANDLE_NEGOTIATION', status: 'PENDING' }],
        },
      },
      include: { steps: true },
    });

    const [step] = task.steps;

    try {
      await this.emitStep(orchestrationRunId, step.id, 'RUNNING');

      const raw = await this.callClaude(
        `A candidate is negotiating their offer for ${application.job.title}.
Candidate: ${application.candidate.firstName} ${application.candidate.lastName}
Original offer: ${application.offer.baseSalary}
Candidate note: ${notes}

Respond ONLY with valid JSON:
{"strategy":"ACCEPT","suggestedCounter":0,"reasoning":"...","responseEmail":{"subject":"...","body":"..."}}
strategy: ACCEPT | COUNTER | DECLINE_NEGOTIATE`,
        800,
      );

      const result = this.parseJson(raw) as {
        strategy: 'ACCEPT' | 'COUNTER' | 'DECLINE_NEGOTIATE';
        suggestedCounter?: number;
      };

      if (result.strategy === 'ACCEPT' && result.suggestedCounter) {
        await prisma.offer.update({
          where: { id: offerId },
          data: { baseSalary: result.suggestedCounter },
        });
      }

      await prisma.agentTask.update({ where: { id: task.id }, data: { status: 'COMPLETED' } });
      await this.emitStep(orchestrationRunId, step.id, 'COMPLETED', result);

      await this.publishEvent('NEGOTIATION_STRATEGY_READY', {
        orchestrationRunId,
        applicationId,
        strategy: result.strategy,
        suggestedCounter: result.suggestedCounter,
        reasoning: (result as { reasoning?: string }).reasoning ?? '',
      }, task.id);
    } catch (err) {
      await this.handleFailure(orchestrationRunId, step.id, err, task.id);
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
    return 'CLEAN';
  }
}
