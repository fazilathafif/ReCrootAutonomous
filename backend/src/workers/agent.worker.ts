import { initBoss, stopBoss, subscribeToEvent } from '../events/event.bus';
import { runDelayReminderScan } from '../jobs/delay-reminder.job';

let agentModulesLoaded = false;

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
