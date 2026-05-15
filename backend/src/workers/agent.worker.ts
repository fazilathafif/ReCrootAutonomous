import { initBoss, stopBoss, subscribeToEvent } from '../events/event.bus';
import { runDelayReminderScan } from '../jobs/delay-reminder.job';
import { prisma } from '../app';
import { publishEvent } from '../events/event.bus';

let agentModulesLoaded = false;

async function recoverStuckInterviewTasks(): Promise<void> {
  const tasks = await prisma.agentTask.findMany({
    where: { agentType: 'INTERVIEW', status: 'RUNNING' },
    include: { steps: { orderBy: { order: 'asc' } } },
  });
  if (tasks.length === 0) return;

  console.log(`[Recovery] Found ${tasks.length} stuck INTERVIEW task(s) — scanning…`);

  for (const task of tasks) {
    if (!task.applicationId || !task.orchestrationRunId) continue;

    const awaitStep = task.steps.find(
      (s) => s.type.startsWith('AWAIT_INTERVIEW_COMPLETION') && s.status === 'RUNNING',
    );
    if (!awaitStep) continue;

    const stepOut = (awaitStep.output ?? {}) as { interviewId?: string };
    const interviewId = stepOut.interviewId;
    if (!interviewId) continue;

    const interview = await prisma.interview.findUnique({
      where: { id: interviewId },
      include: { feedbacks: true },
    });
    if (!interview) continue;

    const hasFeedback = (interview.feedbacks?.length ?? 0) > 0;
    const isResolvable =
      (interview.status === 'COMPLETED' && hasFeedback) ||
      interview.status === 'DECLINED' ||
      interview.status === 'RESCHEDULE_REQUESTED';

    if (!isResolvable) continue;

    // Mark all unfinished steps completed
    for (const step of task.steps) {
      if (step.status === 'PENDING' || step.status === 'RUNNING') {
        await prisma.agentStep.update({
          where: { id: step.id },
          data: {
            status: 'COMPLETED',
            output: step.id === awaitStep.id ? { recovered: true, hasFeedback } : { skipped: true },
          },
        });
      }
    }
    await prisma.agentTask.update({ where: { id: task.id }, data: { status: 'COMPLETED' } });

    const application = await prisma.application.findUnique({
      where: { id: task.applicationId },
      select: { candidateId: true },
    });
    if (!application) continue;

    const avgScore = hasFeedback
      ? interview.feedbacks.reduce((s, f) => s + f.overallScore, 0) / interview.feedbacks.length
      : 0;
    const recs = interview.feedbacks.map((f) => f.recommendation);
    const advance = hasFeedback && (recs.includes('STRONG_YES') || recs.includes('YES') || avgScore >= 3.5);

    if (advance) {
      await prisma.application.update({
        where: { id: task.applicationId },
        data: { stage: 'OFFER', status: 'OFFERED' },
      });
      await publishEvent('CANDIDATE_ADVANCED_TO_OFFER', {
        orchestrationRunId: task.orchestrationRunId,
        applicationId: task.applicationId,
        candidateId: application.candidateId,
        debriefOutput: { recommendation: 'ADVANCE', summary: 'Recovered on startup — feedback positive' },
      });
      console.log(`[Recovery] Task ${task.id} → ADVANCED to offer`);
    } else {
      const reason = interview.status === 'DECLINED'
        ? 'Interviewer declined, no replacement available'
        : 'Interview not completed before server restart';
      await prisma.application.update({
        where: { id: task.applicationId },
        data: { stage: 'FINAL_ROUND', status: 'REJECTED', rejectionReason: reason },
      });
      await publishEvent('CANDIDATE_REJECTED', {
        orchestrationRunId: task.orchestrationRunId,
        applicationId: task.applicationId,
        candidateId: application.candidateId,
        reason,
      });
      console.log(`[Recovery] Task ${task.id} → REJECTED (${reason})`);
    }
  }
}

async function loadAndWireAgents(): Promise<void> {
  if (agentModulesLoaded) return;
  agentModulesLoaded = true;

  const [
    { OrchestratorAgent },
    { InterviewAgent },
    { OfferAgent },
    { ComplianceAgent },
  ] = await Promise.all([
    import('../agents/orchestrator.agent'),
    import('../agents/interview.agent'),
    import('../agents/offer.agent'),
    import('../agents/compliance.agent'),
  ]);

  // ── Orchestrator is the single consumer of all domain events ─────────────
  // It handles state transitions AND dispatches to specialist agents directly.
  const orchestrator = new OrchestratorAgent();
  subscribeToEvent('ORCHESTRATION_STARTED',         (p) => orchestrator.handleEvent('ORCHESTRATION_STARTED', p));
  subscribeToEvent('REQUISITION_PUBLISHED',          (p) => orchestrator.handleEvent('REQUISITION_PUBLISHED', p));
  subscribeToEvent('APPLICATIONS_CREATED',           (p) => orchestrator.handleEvent('APPLICATIONS_CREATED', p));
  subscribeToEvent('SHORTLIST_READY',                (p) => orchestrator.handleEvent('SHORTLIST_READY', p));
  subscribeToEvent('HIRING_DECISION_APPROVED',       (p) => orchestrator.handleEvent('HIRING_DECISION_APPROVED', p));
  subscribeToEvent('HIRING_DECISION_REJECTED',       (p) => orchestrator.handleEvent('HIRING_DECISION_REJECTED', p));
  subscribeToEvent('CANDIDATE_ADVANCED_TO_OFFER',    (p) => orchestrator.handleEvent('CANDIDATE_ADVANCED_TO_OFFER', p));
  subscribeToEvent('CANDIDATE_REJECTED',             (p) => orchestrator.handleEvent('CANDIDATE_REJECTED', p));
  subscribeToEvent('OFFER_ACCEPTED',                 (p) => orchestrator.handleEvent('OFFER_ACCEPTED', p));
  subscribeToEvent('OFFER_DECLINED',                 (p) => orchestrator.handleEvent('OFFER_DECLINED', p));
  subscribeToEvent('OFFER_EXPIRED',                  (p) => orchestrator.handleEvent('OFFER_EXPIRED', p));
  subscribeToEvent('ONBOARDING_COMPLETE',            (p) => orchestrator.handleEvent('ONBOARDING_COMPLETE', p));
  subscribeToEvent('ORCHESTRATION_FAILED',           (p) => orchestrator.handleEvent('ORCHESTRATION_FAILED', p));
  subscribeToEvent('COMPLIANCE_FLAG_RAISED',         (p) => orchestrator.handleEvent('COMPLIANCE_FLAG_RAISED', p));
  subscribeToEvent('COMPLIANCE_FLAG_RESOLVED',       (p) => orchestrator.handleEvent('COMPLIANCE_FLAG_RESOLVED', p));
  subscribeToEvent('MORE_CANDIDATES_REQUESTED',      (p) => orchestrator.handleEvent('MORE_CANDIDATES_REQUESTED', p));

  // ── Side-channel events not routed through the orchestrator ───────────────
  subscribeToEvent('INTERVIEW_FEEDBACK_RECEIVED', (p) => new InterviewAgent().handleFeedback(p));
  subscribeToEvent('INTERVIEWER_DECLINED',         (p) => new InterviewAgent().handleDecline(p));
  subscribeToEvent('OFFER_REVISION_REQUESTED',    (p) => new OfferAgent().handleNegotiation(p));
  subscribeToEvent('COMPLIANCE_CHECK_REQUESTED',  (p) => new ComplianceAgent().run(p));
}

export async function startWorker(): Promise<void> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL not set');

  await initBoss(connectionString);
  console.log('✅ pg-boss worker started');

  await loadAndWireAgents();
  console.log('✅ Agent event subscriptions registered');

  // Recover any interview tasks whose polling loops died on the previous server instance
  await recoverStuckInterviewTasks().catch((e) => console.error('[Recovery] Startup scan failed:', e));

  // Re-run recovery every 2 minutes so tasks stuck mid-run are also resolved autonomously
  setInterval(() => recoverStuckInterviewTasks().catch((e) => console.error('[Recovery] Periodic scan failed:', e)), 2 * 60 * 1000);

  const { ComplianceAgent } = await import('../agents/compliance.agent');
  const complianceAgent = new ComplianceAgent();
  setInterval(() => complianceAgent.passiveScan().catch(console.error), 5 * 60 * 1000);

  // Scan for stale gates and overdue interviews every 30 minutes
  setInterval(() => runDelayReminderScan().catch(console.error), 30 * 60 * 1000);
}

export async function stopWorker(): Promise<void> {
  await stopBoss();
  console.log('pg-boss worker stopped');
}
