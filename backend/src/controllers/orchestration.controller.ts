import { Response } from 'express';
import Anthropic from '@anthropic-ai/sdk';
import { prisma } from '../app';
import { AuthRequest } from '../middleware/auth.middleware';
import { publishEvent } from '../events/event.bus';
import { socketService } from '../services/socket.service';
import { auditLog } from '../middleware/audit.middleware';
import { sendRejectionEmail } from '../services/email.service';

const ai = new Anthropic();

// POST /api/orchestration/runs
export async function startRun(req: AuthRequest, res: Response): Promise<void> {
  const { intent, requisitionId, jobId } = req.body as {
    intent: string;
    requisitionId?: string;
    jobId?: string;
  };

  if (!intent?.trim()) {
    res.status(400).json({ error: 'intent is required' });
    return;
  }

  const run = await prisma.orchestrationRun.create({
    data: {
      intent,
      requisitionId: requisitionId ?? null,
      jobId: jobId ?? null,
      createdById: req.user!.sub,
      status: 'INITIALISING',
    },
    include: {
      createdBy: { select: { id: true, firstName: true, lastName: true } },
      humanGates: { where: { status: 'OPEN' }, select: { id: true, gateType: true, openedAt: true } },
      _count: { select: { agentTasks: true, events: true } },
    },
  });

  // Respond immediately — the run is created; the steps below are post-creation
  // side-effects that must not block or fail the HTTP response.
  res.status(201).json({ run });

  // Fire-and-forget: publish domain event (pg-boss enqueue)
  publishEvent('ORCHESTRATION_STARTED', {
    orchestrationRunId: run.id,
    intent,
    requisitionId,
    createdById: req.user!.sub,
  }).catch((e) => console.error('[startRun] publishEvent failed:', e));

  // Fire-and-forget: audit log (already has internal try-catch)
  void auditLog('ORCHESTRATION_STARTED', 'OrchestrationRun', run.id, {
    performedById: req.user!.sub,
    performedByRole: req.user!.role,
  });

  // Fire-and-forget: socket broadcast (uses optional chaining, won't throw)
  socketService.broadcastNewRun({
    runId: run.id,
    intent,
    createdByName: `${run.createdBy.firstName} ${run.createdBy.lastName}`,
    status: run.status,
    timestamp: new Date().toISOString(),
  });
}

// GET /api/orchestration/runs
export async function listRuns(req: AuthRequest, res: Response): Promise<void> {
  const { status, limit = '20', offset = '0' } = req.query as Record<string, string>;

  const where = status ? { status: status as never } : {};

  const [runs, total] = await Promise.all([
    prisma.orchestrationRun.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit, 10),
      skip: parseInt(offset, 10),
      include: {
        createdBy: { select: { id: true, firstName: true, lastName: true } },
        humanGates: { where: { status: 'OPEN' }, select: { id: true, gateType: true, openedAt: true } },
        _count: { select: { agentTasks: true, events: true } },
      },
    }),
    prisma.orchestrationRun.count({ where }),
  ]);

  res.json({ runs, total });
}

// GET /api/orchestration/runs/:runId
export async function getRun(req: AuthRequest, res: Response): Promise<void> {
  const { runId } = req.params;

  const run = await prisma.orchestrationRun.findUnique({
    where: { id: runId },
    include: {
      createdBy: { select: { id: true, firstName: true, lastName: true, role: true } },
      agentTasks: {
        orderBy: { createdAt: 'asc' },
        include: { steps: { orderBy: { order: 'asc' } } },
      },
      events: { orderBy: { createdAt: 'asc' } },
      humanGates: {
        orderBy: { openedAt: 'desc' },
        include: { actionedBy: { select: { id: true, firstName: true, lastName: true } } },
      },
    },
  });

  if (!run) {
    res.status(404).json({ error: 'Run not found' });
    return;
  }

  res.json({ run });
}

// POST /api/orchestration/runs/:runId/gates/:gateId/action
export async function actionGate(req: AuthRequest, res: Response): Promise<void> {
  const { runId, gateId } = req.params;
  const { action, modifications, note } = req.body as {
    action: 'APPROVE' | 'REJECT';
    modifications?: object;
    note?: string;
  };

  if (!['APPROVE', 'REJECT'].includes(action)) {
    res.status(400).json({ error: 'action must be APPROVE or REJECT' });
    return;
  }

  const gate = await prisma.humanGate.findUnique({ where: { id: gateId } });
  if (!gate || gate.orchestrationRunId !== runId) {
    res.status(404).json({ error: 'Gate not found' });
    return;
  }
  if (gate.status !== 'OPEN') {
    res.status(409).json({ error: 'Gate is not open' });
    return;
  }

  const gateStatus = action === 'APPROVE' ? 'APPROVED' : 'REJECTED';

  const updated = await prisma.humanGate.update({
    where: { id: gateId },
    data: {
      status: gateStatus,
      actionedById: req.user!.sub,
      actionedAt: new Date(),
      actionNote: note ?? null,
      humanModifications: modifications ?? undefined,
    },
  });

  await auditLog(
    action === 'APPROVE' ? 'HUMAN_GATE_APPROVED' : 'HUMAN_GATE_REJECTED',
    'HumanGate',
    gateId,
    {
      performedById: req.user!.sub,
      performedByRole: req.user!.role,
      explanation: note,
    },
  );

  // Publish the decision event so OrchestratorAgent can advance the run
  if (gate.gateType === 'HIRING_DECISION') {
    const eventType = action === 'APPROVE' ? 'HIRING_DECISION_APPROVED' : 'HIRING_DECISION_REJECTED';
    const prePopulated = gate.prePopulatedData as { jobId?: string; applicationIds?: string[]; rankedShortlist?: Array<{ applicationId: string; candidateName: string }> };
    const mods = modifications as { selectedApplicationIds?: string[] } | undefined;
    const approvedIds = action === 'APPROVE'
      ? (mods?.selectedApplicationIds?.length ? mods.selectedApplicationIds : (prePopulated.applicationIds ?? []))
      : [];
    await publishEvent(eventType, {
      orchestrationRunId: runId,
      jobId: prePopulated.jobId ?? '',
      approvedApplicationIds: approvedIds,
      humanModifications: modifications,
      note,
    } as never);

    // Fire-and-forget rejection emails for candidates not selected
    if (action === 'APPROVE') {
      const shortlist = prePopulated.rankedShortlist ?? [];
      const rejectedEntries = shortlist.filter((e) => !approvedIds.includes(e.applicationId));
      if (rejectedEntries.length > 0) {
        void (async () => {
          const setting = await prisma.systemSettings.findUnique({ where: { key: 'REJECTION_EMAIL_CONFIG' } });
          const cfg = (setting?.value ?? {}) as { afterHiringDecision?: boolean };
          if (cfg.afterHiringDecision === false) return;

          const jobTitle = await prisma.job.findFirst({ where: { id: prePopulated.jobId ?? '' }, select: { title: true } })
            .then((j) => j?.title ?? 'the role');

          await Promise.all(
            rejectedEntries.map(async (entry) => {
              const app = await prisma.application.findUnique({
                where: { id: entry.applicationId },
                include: { candidate: { select: { email: true } } },
              });
              if (!app) return;
              return sendRejectionEmail({
                candidateName:  entry.candidateName,
                candidateEmail: app.candidate.email,
                jobTitle,
                stage: 'SHORTLIST',
              }).catch((e: unknown) => console.error('[actionGate] Shortlist rejection email failed:', e));
            }),
          );
        })().catch((e: unknown) => console.error('[actionGate] Shortlist rejection batch failed:', e));
      }
    }
  }

  if (gate.gateType === 'OFFER_SIGNOFF') {
    // OfferAgent is polling for this gate — it will detect status change via pg-boss poll job
    // Just broadcast the actioned event so listeners update UI
  }

  if (gate.gateType === 'COMPLIANCE_FLAG') {
    await publishEvent('COMPLIANCE_FLAG_RESOLVED', {
      orchestrationRunId: runId,
      gateId,
      resolvedById: req.user!.sub,
      dismissed: action === 'APPROVE',
      note,
    });
  }

  socketService.broadcastToRun(runId, 'agent:gate:actioned', {
    gateId,
    gateType: gate.gateType,
    action,
    actionedById: req.user!.sub,
    timestamp: new Date().toISOString(),
  });

  res.json({ gate: updated });
}

// POST /api/orchestration/runs/:runId/pause
export async function pauseRun(req: AuthRequest, res: Response): Promise<void> {
  const { runId } = req.params;
  const { reason } = req.body as { reason?: string };

  const run = await prisma.orchestrationRun.findUnique({ where: { id: runId } });
  if (!run) { res.status(404).json({ error: 'Run not found' }); return; }

  const updated = await prisma.orchestrationRun.update({
    where: { id: runId },
    data: { status: 'PAUSED', pausedReason: reason ?? null },
  });

  await auditLog('ORCHESTRATION_PAUSED', 'OrchestrationRun', runId, {
    performedById: req.user!.sub,
    performedByRole: req.user!.role,
    explanation: reason,
  });

  socketService.broadcastPhaseChanged(runId, run.status, 'PAUSED');
  res.json({ run: updated });
}

// POST /api/orchestration/runs/:runId/resume
export async function resumeRun(req: AuthRequest, res: Response): Promise<void> {
  const { runId } = req.params;

  const run = await prisma.orchestrationRun.findUnique({ where: { id: runId } });
  if (!run) { res.status(404).json({ error: 'Run not found' }); return; }
  if (run.status !== 'PAUSED') { res.status(409).json({ error: 'Run is not paused' }); return; }

  const prevPhase = (run.metadata as { phaseBeforePause?: string } | null)?.phaseBeforePause
    ?? 'REQUISITION_PHASE';

  const updated = await prisma.orchestrationRun.update({
    where: { id: runId },
    data: { status: prevPhase as never, pausedReason: null },
  });

  socketService.broadcastPhaseChanged(runId, 'PAUSED', prevPhase);
  res.json({ run: updated });
}

// GET /api/orchestration/runs/:runId/activity
export async function getActivity(req: AuthRequest, res: Response): Promise<void> {
  const { runId } = req.params;
  const { limit = '50', offset = '0' } = req.query as Record<string, string>;

  const [events, steps] = await Promise.all([
    prisma.agentEvent.findMany({
      where: { orchestrationRunId: runId },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit, 10),
      skip: parseInt(offset, 10),
    }),
    prisma.agentStep.findMany({
      where: { task: { orchestrationRunId: runId } },
      orderBy: { createdAt: 'desc' },
      take: parseInt(limit, 10),
      skip: parseInt(offset, 10),
      include: { task: { select: { agentType: true } } },
    }),
  ]);

  // Merge and sort by timestamp descending
  const activity = [
    ...events.map((e) => ({ kind: 'event' as const, ts: e.createdAt, data: e })),
    ...steps.map((s) => ({ kind: 'step' as const, ts: s.completedAt ?? s.createdAt, data: s })),
  ].sort((a, b) => b.ts.getTime() - a.ts.getTime()).slice(0, parseInt(limit, 10));

  res.json({ activity });
}

// POST /api/orchestration/runs/:runId/override
export async function overrideRun(req: AuthRequest, res: Response): Promise<void> {
  const { runId } = req.params;
  const { action, phase, reason } = req.body as {
    action: 'FORCE_PHASE' | 'ABORT';
    phase?: string;
    reason?: string;
  };

  const run = await prisma.orchestrationRun.findUnique({ where: { id: runId } });
  if (!run) { res.status(404).json({ error: 'Run not found' }); return; }

  if (action === 'ABORT') {
    const updated = await prisma.orchestrationRun.update({
      where: { id: runId },
      data: { status: 'FAILED', failedAt: new Date(), pausedReason: reason ?? 'Manual abort' },
    });
    socketService.broadcastRunFailed(runId, { reason: reason ?? 'Manual abort' });
    res.json({ run: updated });
    return;
  }

  if (action === 'FORCE_PHASE' && phase) {
    const old = run.status;
    const updated = await prisma.orchestrationRun.update({
      where: { id: runId },
      data: { status: phase as never },
    });
    socketService.broadcastPhaseChanged(runId, old, phase);
    res.json({ run: updated });
    return;
  }

  res.status(400).json({ error: 'Invalid override action' });
}

// POST /api/orchestration/runs/:runId/source-more
export async function sourceMore(req: AuthRequest, res: Response): Promise<void> {
  const { runId } = req.params;
  const { reason } = req.body as { reason?: string };

  const run = await prisma.orchestrationRun.findUnique({ where: { id: runId } });
  if (!run) { res.status(404).json({ error: 'Run not found' }); return; }
  if (['COMPLETED', 'FAILED'].includes(run.status)) {
    res.status(409).json({ error: 'Cannot source more candidates for a completed or failed run' });
    return;
  }

  await publishEvent('MORE_CANDIDATES_REQUESTED', {
    orchestrationRunId: runId,
    reason: reason ?? 'HR Admin requested additional candidates',
    requestedById: req.user!.sub,
  });

  void auditLog('MORE_CANDIDATES_REQUESTED', 'OrchestrationRun', runId, {
    performedById: req.user!.sub,
    performedByRole: req.user!.role,
    explanation: reason,
  });

  res.json({ success: true });
}
// POST /api/orchestration/runs/:runId/recover-interviews
// Unblocks stuck RUNNING interview tasks after a server restart kills the polling loops.
export async function recoverInterviews(req: AuthRequest, res: Response): Promise<void> {
  const { runId } = req.params;
  const run = await prisma.orchestrationRun.findUnique({ where: { id: runId } });
  if (!run) { res.status(404).json({ error: 'Run not found' }); return; }

  const tasks = await prisma.agentTask.findMany({
    where: { orchestrationRunId: runId, agentType: 'INTERVIEW', status: 'RUNNING' },
    include: { steps: { orderBy: { order: 'asc' } } },
  });

  const results: Array<{ taskId: string; applicationId: string | null; outcome: string }> = [];

  for (const task of tasks) {
    if (!task.applicationId) continue;

    // Find the currently RUNNING await step and the interview it references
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
    const isDone = interview.status === 'COMPLETED' || interview.status === 'DECLINED';
    const isStuck = isDone || interview.status === 'RESCHEDULE_REQUESTED';
    if (!isStuck) { results.push({ taskId: task.id, applicationId: task.applicationId, outcome: 'skipped_still_pending' }); continue; }

    // Mark all pending/running steps as completed
    for (const step of task.steps) {
      if (step.status === 'PENDING' || step.status === 'RUNNING') {
        await prisma.agentStep.update({
          where: { id: step.id },
          data: { status: 'COMPLETED', output: step.id === awaitStep.id ? { recovered: true, hasFeedback } : { skipped: true } },
        });
      }
    }
    await prisma.agentTask.update({ where: { id: task.id }, data: { status: 'COMPLETED' } });

    // Determine outcome from feedback or interview disposition
    let recommendation: string = 'REJECT';
    if (hasFeedback) {
      const avgScore = interview.feedbacks.reduce((s, f) => s + f.overallScore, 0) / interview.feedbacks.length;
      const recs = interview.feedbacks.map((f) => f.recommendation);
      if (recs.includes('STRONG_YES') || recs.includes('YES') || avgScore >= 3.5) recommendation = 'ADVANCE';
    }

    const application = await prisma.application.findUnique({ where: { id: task.applicationId }, select: { candidateId: true, tenantId: true } });
    if (!application) continue;

    if (recommendation === 'ADVANCE') {
      await prisma.application.update({
        where: { id: task.applicationId },
        data: { stage: 'OFFER', status: 'OFFERED' },
      });
      await publishEvent('CANDIDATE_ADVANCED_TO_OFFER', {
        orchestrationRunId: runId,
        applicationId: task.applicationId,
        candidateId: application.candidateId,
        debriefOutput: { recommendation: 'ADVANCE', summary: 'Recovered from stuck interview task — feedback positive' },
      });
      results.push({ taskId: task.id, applicationId: task.applicationId, outcome: 'advanced_to_offer' });
    } else {
      const reason = interview.status === 'DECLINED' ? 'Interviewer declined, no replacement' : 'No feedback submitted / interview not completed';
      await prisma.application.update({
        where: { id: task.applicationId },
        data: { stage: 'FINAL_ROUND', status: 'REJECTED', rejectionReason: reason },
      });
      await publishEvent('CANDIDATE_REJECTED', {
        orchestrationRunId: runId,
        applicationId: task.applicationId,
        candidateId: application.candidateId,
        reason,
      });
      results.push({ taskId: task.id, applicationId: task.applicationId, outcome: 'rejected' });
    }
  }

  socketService.broadcastToRun(runId, 'agent:alert', {
    type: 'INTERVIEWS_RECOVERED',
    message: `Recovered ${results.length} stuck interview task(s).`,
    timestamp: new Date().toISOString(),
  });

  res.json({ recovered: results.length, results });
}

// POST /api/orchestration/runs/:runId/gates/:gateId/regenerate-letter
export async function regenerateOfferLetter(req: AuthRequest, res: Response): Promise<void> {
  const { runId, gateId } = req.params;

  const gate = await prisma.humanGate.findUnique({
    where: { id: gateId },
    select: { id: true, orchestrationRunId: true, gateType: true, prePopulatedData: true },
  });
  if (!gate || gate.orchestrationRunId !== runId || gate.gateType !== 'OFFER_SIGNOFF') {
    res.status(404).json({ error: 'OFFER_SIGNOFF gate not found for this run' });
    return;
  }

  const pre = gate.prePopulatedData as {
    offerTerms?: {
      recommendedBaseSalary?: number;
      recommendedBonus?: number;
      recommendedEquity?: number;
      currency?: string;
      expiryDays?: number;
      rationale?: string;
    };
    applicationId?: string;
  };

  const application = pre.applicationId
    ? await prisma.application.findUnique({
        where: { id: pre.applicationId },
        include: { candidate: { select: { firstName: true, lastName: true, expectedSalary: true } }, job: { select: { title: true } } },
      })
    : null;

  const terms = pre.offerTerms ?? {};
  const candidateName = application
    ? `${application.candidate.firstName} ${application.candidate.lastName}`
    : 'the candidate';
  const jobTitle = application?.job.title ?? 'the role';

  const raw = await ai.messages.create({
    model: 'claude-opus-4-7',
    max_tokens: 1200,
    messages: [{
      role: 'user',
      content: `Draft a professional employment offer letter. Respond ONLY with valid JSON — no markdown, no commentary:
{"subject":"...","body":"..."}

Candidate: ${candidateName}
Role: ${jobTitle}
Base salary: ${terms.recommendedBaseSalary ?? 0} ${terms.currency ?? 'USD'}
Bonus: ${terms.recommendedBonus ?? 0}
Equity: ${terms.recommendedEquity != null ? (Number(terms.recommendedEquity) * 100).toFixed(2) + '%' : 'none'}
Expires in: ${terms.expiryDays ?? 5} days
Rationale: ${terms.rationale ?? ''}

Write a warm, professional letter body (3-4 paragraphs). Subject line should be concise.`,
    }],
  });

  const text = raw.content[0].type === 'text' ? raw.content[0].text : '';
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) { res.status(500).json({ error: 'AI failed to return valid JSON' }); return; }

  let letter: { subject?: string; body?: string };
  try { letter = JSON.parse(jsonMatch[0]); }
  catch { res.status(500).json({ error: 'AI response could not be parsed' }); return; }

  res.json({ subject: letter.subject ?? '', body: letter.body ?? '' });
}

// PATCH /api/orchestration/runs/:runId/gates/:gateId/offer-letter
export async function updateOfferLetter(req: AuthRequest, res: Response): Promise<void> {
  const { runId, gateId } = req.params;
  const { subject, body } = req.body as { subject: string; body: string };

  if (typeof subject !== 'string' || typeof body !== 'string') {
    res.status(400).json({ error: 'subject and body are required strings' });
    return;
  }

  const gate = await prisma.humanGate.findUnique({
    where: { id: gateId },
    select: { id: true, orchestrationRunId: true, gateType: true, humanModifications: true },
  });
  if (!gate || gate.orchestrationRunId !== runId || gate.gateType !== 'OFFER_SIGNOFF') {
    res.status(404).json({ error: 'OFFER_SIGNOFF gate not found for this run' });
    return;
  }

  const existing = (gate.humanModifications ?? {}) as Record<string, unknown>;
  const updated = await prisma.humanGate.update({
    where: { id: gateId },
    data: { humanModifications: { ...existing, offerLetter: { subject, body } } },
  });

  void auditLog('HUMAN_GATE_OPENED', 'HumanGate', gateId, {
    performedById: req.user!.sub,
    performedByRole: req.user!.role,
    explanation: 'HR Admin edited offer letter content',
  });

  res.json({ humanModifications: updated.humanModifications });
}

export async function listGates(req: AuthRequest, res: Response): Promise<void> {
  const { runId } = req.params;

  const gates = await prisma.humanGate.findMany({
    where: { orchestrationRunId: runId },
    orderBy: { openedAt: 'desc' },
    include: {
      actionedBy: { select: { id: true, firstName: true, lastName: true } },
    },
  });

  res.json({ gates });
}

// POST /api/orchestration/runs/:runId/applications/:applicationId/advance-stage
export async function advanceApplicationStage(req: AuthRequest, res: Response): Promise<void> {
  const { runId, applicationId } = req.params;
  const { targetStage, targetStatus, comment } = req.body as {
    targetStage: string;
    targetStatus: string;
    comment: string;
  };

  if (!comment?.trim()) {
    res.status(400).json({ error: 'comment is required for audit purposes' });
    return;
  }
  if (!targetStage || !targetStatus) {
    res.status(400).json({ error: 'targetStage and targetStatus are required' });
    return;
  }

  const application = await prisma.application.findUnique({
    where: { id: applicationId },
    include: { candidate: { select: { id: true } } },
  });
  if (!application) {
    res.status(404).json({ error: 'Application not found' });
    return;
  }

  const fromStage  = application.stage;
  const fromStatus = application.status;

  // Update the application
  const updated = await prisma.application.update({
    where: { id: applicationId },
    data: { stage: targetStage as never, status: targetStatus as never },
  });

  // Mark any running AWAIT_INTERVIEW_COMPLETION steps for this application as COMPLETED
  // so InterviewAgent polling loops exit cleanly
  const runningAwaitSteps = await prisma.agentStep.findMany({
    where: {
      type: { startsWith: 'AWAIT_INTERVIEW_COMPLETION' },
      status: 'RUNNING',
      task: { applicationId, orchestrationRunId: runId },
    },
  });

  await Promise.all(
    runningAwaitSteps.map((step) =>
      prisma.agentStep.update({
        where: { id: step.id },
        data: {
          status: 'COMPLETED',
          completedAt: new Date(),
          output: {
            skipped: true,
            reason: 'HR Admin lifecycle override',
            skippedByUserId: req.user!.sub,
          },
        },
      }),
    ),
  );

  // Mark all RUNNING interview agent tasks for this application as COMPLETED
  await prisma.agentTask.updateMany({
    where: {
      applicationId,
      orchestrationRunId: runId,
      agentType: 'INTERVIEW',
      status: 'RUNNING',
    },
    data: { status: 'COMPLETED' },
  });

  await auditLog('HR_APPLICATION_STAGE_OVERRIDE', 'Application', applicationId, {
    performedById:   req.user!.sub,
    performedByRole: req.user!.role,
    explanation:     comment,
    inputSnapshot:   { fromStage, toStage: targetStage, fromStatus, toStatus: targetStatus },
  });

  if (targetStage === 'OFFER' && targetStatus === 'OFFERED') {
    await publishEvent('CANDIDATE_ADVANCED_TO_OFFER', {
      orchestrationRunId: runId,
      applicationId,
      candidateId: application.candidateId,
      debriefOutput: {},
    });
  }

  socketService.broadcastToRun(runId, 'agent:step:completed', {
    applicationId,
    fromStage,
    toStage: targetStage,
    overriddenByUserId: req.user!.sub,
    timestamp: new Date().toISOString(),
  });

  const skippedStages = runningAwaitSteps.map((s) => s.type);

  res.json({ application: updated, skippedStages });
}
