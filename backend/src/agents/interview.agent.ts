import { prisma } from '../app';
import { BaseAgent } from './base.agent';
import {
  HiringDecisionApprovedPayload,
  InterviewFeedbackReceivedPayload,
  InterviewerDeclinedPayload,
} from '../events/event.types';
import { sendInterviewInvitations, sendRejectionEmail } from '../services/email.service';
import { socketService } from '../services/socket.service';

interface InterviewStage {
  order: number;
  name: string;
  type: string;
  duration: number;
}

async function loadInterviewStages(): Promise<InterviewStage[]> {
  const setting = await prisma.systemSettings.findUnique({
    where: { key: 'INTERVIEW_STAGES_CONFIG' },
  });
  const cfg = (setting?.value ?? {}) as { stages?: InterviewStage[] };
  if (cfg.stages && cfg.stages.length > 0) return cfg.stages;
  return [
    { order: 1, name: 'Technical Interview', type: 'TECHNICAL',  duration: 60 },
    { order: 2, name: 'HR Interview',         type: 'BEHAVIORAL', duration: 45 },
  ];
}

function toInterviewType(type: string): 'VIDEO' | 'PANEL' | 'TECHNICAL' | 'BEHAVIORAL' | 'PHONE_SCREEN' | 'ONSITE' {
  const map: Record<string, 'VIDEO' | 'PANEL' | 'TECHNICAL' | 'BEHAVIORAL' | 'PHONE_SCREEN' | 'ONSITE'> = {
    TECHNICAL: 'TECHNICAL', BEHAVIORAL: 'BEHAVIORAL', VIDEO: 'VIDEO',
    PANEL: 'PANEL', PHONE: 'PHONE_SCREEN', PHONE_SCREEN: 'PHONE_SCREEN',
    IN_PERSON: 'ONSITE', ONSITE: 'ONSITE',
  };
  return map[type.toUpperCase()] ?? 'VIDEO';
}

export class InterviewAgent extends BaseAgent {
  constructor() {
    super('INTERVIEW');
  }

  async run(payload: HiringDecisionApprovedPayload & { _agentEventId?: string }): Promise<void> {
    const { orchestrationRunId, approvedApplicationIds } = payload;

    const run = await prisma.orchestrationRun.findUnique({ where: { id: orchestrationRunId } });
    if (!run) return;

    for (const applicationId of approvedApplicationIds) {
      const current = await prisma.orchestrationRun.findUnique({
        where: { id: orchestrationRunId },
        select: { status: true },
      });
      if (!current || current.status !== 'INTERVIEW_PHASE') break;
      await this.processApplication(orchestrationRunId, applicationId, run.createdById);
    }
  }

  private async processApplication(
    orchestrationRunId: string,
    applicationId: string,
    createdById: string,
  ): Promise<void> {
    const application = await prisma.application.findUnique({
      where: { id: applicationId },
      include: {
        candidate: true,
        job: { include: { requisition: true } },
      },
    });
    if (!application) return;

    const stages = await loadInterviewStages();
    const c = application.candidate;
    const job = application.job;

    // Build all steps upfront: N × 3 per stage + GENERATE_DEBRIEF + ADVANCE_OR_CLOSE
    const stepDefs: Array<{ order: number; type: string }> = [];
    stages.forEach((stage, i) => {
      const base = i * 3;
      stepDefs.push({ order: base + 1, type: `GENERATE_INTERVIEW_BRIEF_${i + 1}` });
      stepDefs.push({ order: base + 2, type: `SUGGEST_SCHEDULE_SLOTS_${i + 1}` });
      stepDefs.push({ order: base + 3, type: `AWAIT_INTERVIEW_COMPLETION_${i + 1}` });
    });
    const debriefOrder = stages.length * 3 + 1;
    const advanceOrder = stages.length * 3 + 2;
    stepDefs.push({ order: debriefOrder, type: 'GENERATE_DEBRIEF' });
    stepDefs.push({ order: advanceOrder, type: 'ADVANCE_OR_CLOSE' });

    const task = await prisma.agentTask.create({
      data: {
        createdById,
        tenantId: application.tenantId,
        intent: `Interview process for ${c.firstName} ${c.lastName} (${stages.length} stage${stages.length > 1 ? 's' : ''})`,
        status: 'RUNNING',
        taskType: 'INTERVIEW',
        agentType: 'INTERVIEW',
        orchestrationRunId,
        applicationId,
        steps: { create: stepDefs.map((s) => ({ ...s, status: 'PENDING' })) },
      },
      include: { steps: { orderBy: { order: 'asc' } } },
    });

    const getStep = (type: string) => task.steps.find((s) => s.type === type)!;
    const debriefStep  = getStep('GENERATE_DEBRIEF');
    const advanceStep  = getStep('ADVANCE_OR_CLOSE');

    try {
      let earlyReject = false;

      // ── Multi-stage interview loop ────────────────────────────────────────────
      for (let i = 0; i < stages.length; i++) {
        const stage = stages[i];
        const briefStep    = getStep(`GENERATE_INTERVIEW_BRIEF_${i + 1}`);
        const scheduleStep = getStep(`SUGGEST_SCHEDULE_SLOTS_${i + 1}`);
        const awaitStep    = getStep(`AWAIT_INTERVIEW_COMPLETION_${i + 1}`);

        // ── Brief ───────────────────────────────────────────────────────────────
        await this.emitStep(orchestrationRunId, briefStep.id, 'RUNNING');

        const briefRaw = await this.callClaude(
          `Prepare an interview brief for the ${stage.name}. Respond ONLY with valid JSON:
{
  "candidateSummary": "2 sentence overview",
  "strengthsToValidate": ["max 3"],
  "gapsToProbe": ["max 3"],
  "suggestedQuestions": [{"area":"...","question":"...","whatToLookFor":"..."}],
  "redFlags": ["max 2"],
  "evaluationRubric": [{"dimension":"...","weight":0,"description":"..."}]
}
4 questions, 3 rubric dimensions.

Candidate: ${c.firstName} ${c.lastName}
Title: ${c.currentTitle ?? 'N/A'}, Company: ${c.currentCompany ?? 'N/A'}
Years exp: ${c.yearsOfExp ?? 'N/A'}
Skills: ${c.skills.join(', ')}
Role: ${job.title}
Interview type: ${stage.type}`,
          1200,
        );

        const brief = this.parseJson(briefRaw);
        await this.emitStep(orchestrationRunId, briefStep.id, 'COMPLETED', {
          ...brief, stageName: stage.name, stageIndex: i,
        });

        if (i === 0) {
          await prisma.application.update({
            where: { id: applicationId },
            data: { stage: 'FIRST_ROUND' },
          });
        }

        // ── Schedule ────────────────────────────────────────────────────────────
        await this.emitStep(orchestrationRunId, scheduleStep.id, 'RUNNING');

        const now = new Date();
        const slots = [1, 2, 3].map((n) => {
          const d = new Date(now);
          d.setDate(d.getDate() + (i * 3) + n * 2);
          d.setHours(10 + n, 0, 0, 0);
          return { slot: d.toISOString(), duration: stage.duration, label: `Option ${n}` };
        });

        await this.emitStep(orchestrationRunId, scheduleStep.id, 'COMPLETED', {
          slots, stageName: stage.name, stageIndex: i,
        });

        // Create Interview record
        const scheduledAt = new Date(slots[0].slot);
        const interview = await prisma.interview.create({
          data: {
            applicationId,
            tenantId: application.tenantId,
            type: toInterviewType(stage.type),
            scheduledAt,
            duration: stage.duration,
            status: 'SCHEDULED',
            stageIndex: i,
            stageName: stage.name,
            briefingData: brief,
          },
        });

        const assignedInterviewer = await prisma.user.findFirst({
          where: { role: 'INTERVIEWER' },
          orderBy: { interviewsAsInterviewer: { _count: 'asc' } },
          select: { id: true, firstName: true, lastName: true, email: true },
        });

        if (assignedInterviewer) {
          await prisma.interview.update({
            where: { id: interview.id },
            data: { interviewers: { connect: { id: assignedInterviewer.id } } },
          });

          await sendInterviewInvitations({
            interviewerName:  `${assignedInterviewer.firstName} ${assignedInterviewer.lastName}`,
            interviewerEmail: assignedInterviewer.email,
            candidateName:    `${c.firstName} ${c.lastName}`,
            candidateEmail:   application.candidate.email,
            jobTitle:         job.title,
            scheduledAt,
            duration:         stage.duration,
            interviewType:    toInterviewType(stage.type),
          }).catch((e) => console.error('[InterviewAgent] Email send failed:', e));
        }

        // ── Await completion ─────────────────────────────────────────────────────
        await this.emitStep(orchestrationRunId, awaitStep.id, 'RUNNING', {
          stageName:     stage.name,
          stageIndex:    i,
          interviewId:   interview.id,
          interviewers:  assignedInterviewer
            ? [{ id: assignedInterviewer.id, name: `${assignedInterviewer.firstName} ${assignedInterviewer.lastName}` }]
            : [],
          candidateName: `${c.firstName} ${c.lastName}`,
          scheduledAt:   scheduledAt.toISOString(),
        });

        const pollInterval = 30 * 1000;
        const maxPolls     = (48 * 60 * 60 * 1000) / pollInterval;
        let feedbacksReady = false;
        let runAdvanced    = false;

        for (let p = 0; p < maxPolls; p++) {
          await new Promise((r) => setTimeout(r, pollInterval));

          // Exit if run phase changed or HR override marked this step completed
          const [currentRun, awaitStepRefresh] = await Promise.all([
            prisma.orchestrationRun.findUnique({ where: { id: orchestrationRunId }, select: { status: true } }),
            prisma.agentStep.findUnique({ where: { id: awaitStep.id } }),
          ]);

          if (!currentRun || currentRun.status !== 'INTERVIEW_PHASE') {
            runAdvanced = true;
            break;
          }
          if (awaitStepRefresh?.status === 'COMPLETED') {
            // HR override completed this step — check if it was an early-exit override
            const out = (awaitStepRefresh.output ?? {}) as { skipped?: boolean };
            if (out.skipped) { runAdvanced = true; }
            break;
          }

          const updated = await prisma.interview.findUnique({
            where: { id: interview.id },
            include: { feedbacks: true },
          });

          if (updated?.status === 'COMPLETED' && (updated.feedbacks?.length ?? 0) > 0) {
            feedbacksReady = true;
            break;
          }

          // Exit early if the interview was declined or reschedule was never actioned
          if (updated?.status === 'DECLINED' || updated?.status === 'RESCHEDULE_REQUESTED') {
            break;
          }
        }

        if (runAdvanced) {
          await prisma.application.update({
            where: { id: applicationId },
            data: { stage: 'FINAL_ROUND', status: 'REJECTED', rejectionReason: 'Position filled or HR override' },
          });
          await prisma.agentTask.update({ where: { id: task.id }, data: { status: 'COMPLETED' } });
          for (const step of [awaitStep, debriefStep, advanceStep]) {
            await this.emitStep(orchestrationRunId, step.id, 'COMPLETED', { skipped: true });
          }
          return;
        }

        await this.emitStep(orchestrationRunId, awaitStep.id, 'COMPLETED', {
          feedbacksReady, stageName: stage.name, stageIndex: i,
        });

        // ── Stage-level debrief to decide continue/reject ───────────────────────
        if (i < stages.length - 1) {
          const stageDec = await this.getStageDecision(applicationId, interview.id, c, job.title, stage.name);
          if (stageDec === 'REJECT') {
            earlyReject = true;

            await prisma.application.update({
              where: { id: applicationId },
              data: { stage: 'FINAL_ROUND', status: 'REJECTED', rejectionReason: `Rejected at ${stage.name}` },
            });

            // Mark remaining steps skipped
            for (let j = i + 1; j < stages.length; j++) {
              await this.emitStep(orchestrationRunId, getStep(`GENERATE_INTERVIEW_BRIEF_${j + 1}`).id, 'COMPLETED', { skipped: true });
              await this.emitStep(orchestrationRunId, getStep(`SUGGEST_SCHEDULE_SLOTS_${j + 1}`).id, 'COMPLETED', { skipped: true });
              await this.emitStep(orchestrationRunId, getStep(`AWAIT_INTERVIEW_COMPLETION_${j + 1}`).id, 'COMPLETED', { skipped: true });
            }
            break;
          }
        }
      }

      // ── Final debrief (aggregates all stage feedbacks) ────────────────────────
      await this.emitStep(orchestrationRunId, debriefStep.id, 'RUNNING');
      await this.generateDebrief(orchestrationRunId, debriefStep.id, applicationId, c, job.title);

      // ── Advance or close ──────────────────────────────────────────────────────
      await this.emitStep(orchestrationRunId, advanceStep.id, 'RUNNING');

      const debriefResult   = await prisma.agentStep.findUnique({ where: { id: debriefStep.id } });
      const recommendation  = (debriefResult?.output as { recommendation?: string } | null)
        ?.recommendation ?? (earlyReject ? 'REJECT' : 'HOLD');

      if (!earlyReject && recommendation === 'ADVANCE') {
        await prisma.application.update({
          where: { id: applicationId },
          data: { stage: 'OFFER', status: 'OFFERED' },
        });

        await prisma.agentTask.update({ where: { id: task.id }, data: { status: 'COMPLETED' } });
        await this.emitStep(orchestrationRunId, advanceStep.id, 'COMPLETED', { advanced: true });

        const debriefOutput = (debriefResult?.output ?? {}) as object;
        await this.publishEvent('CANDIDATE_ADVANCED_TO_OFFER', {
          orchestrationRunId,
          applicationId,
          candidateId: application.candidateId,
          debriefOutput,
        });
      } else {
        if (!earlyReject) {
          await prisma.application.update({
            where: { id: applicationId },
            data: { stage: 'FINAL_ROUND', status: 'REJECTED', rejectionReason: 'Interview assessment' },
          });
        }

        await prisma.agentTask.update({ where: { id: task.id }, data: { status: 'COMPLETED' } });
        await this.emitStep(orchestrationRunId, advanceStep.id, 'COMPLETED', { advanced: false });

        void this.sendRejectionIfEnabled(
          `${c.firstName} ${c.lastName}`,
          application.candidate.email,
          job.title,
          c.skills,
          debriefResult?.output,
        ).catch((e: unknown) => console.error('[InterviewAgent] Rejection email failed:', e));

        await this.publishEvent('CANDIDATE_REJECTED', {
          orchestrationRunId,
          applicationId,
          candidateId: application.candidateId,
          reason: 'Interview assessment: ' + recommendation,
        });
      }
    } catch (err) {
      const advanceStepFresh = await prisma.agentStep.findUnique({ where: { id: advanceStep.id } });
      await this.handleFailure(orchestrationRunId, advanceStepFresh?.id ?? advanceStep.id, err, task.id);
    }
  }

  async handleDecline(
    payload: InterviewerDeclinedPayload & { _agentEventId?: string },
  ): Promise<void> {
    const { interviewId, applicationId, orchestrationRunId } = payload;

    const interview = await prisma.interview.findUnique({
      where: { id: interviewId },
      include: {
        interviewers: { select: { id: true } },
        application: { include: { candidate: true, job: true } },
      },
    });
    if (!interview) return;

    const excludeIds = interview.interviewers.map((iv) => iv.id);
    const nextInterviewer = await prisma.user.findFirst({
      where: { role: 'INTERVIEWER', id: { notIn: excludeIds } },
      orderBy: { interviewsAsInterviewer: { _count: 'asc' } },
      select: { id: true, firstName: true, lastName: true, email: true },
    });

    if (!nextInterviewer) {
      socketService.broadcastToRun(orchestrationRunId, 'agent:alert', {
        type: 'NO_INTERVIEWER_AVAILABLE',
        interviewId,
        applicationId,
        message: `All available interviewers have declined for ${interview.application.candidate.firstName} ${interview.application.candidate.lastName}. Manual assignment required.`,
      });
      return;
    }

    await prisma.interview.update({
      where: { id: interviewId },
      data: {
        status: 'SCHEDULED',
        declineReason: null,
        interviewers: { set: [{ id: nextInterviewer.id }] },
      },
    });

    const awaitStep = await prisma.agentStep.findFirst({
      where: {
        type: { startsWith: 'AWAIT_INTERVIEW_COMPLETION' },
        status: 'RUNNING',
        task: { applicationId },
      },
    });
    if (awaitStep) {
      await prisma.agentStep.update({
        where: { id: awaitStep.id },
        data: {
          output: {
            ...(awaitStep.output as object ?? {}),
            interviewers: [{ id: nextInterviewer.id, name: `${nextInterviewer.firstName} ${nextInterviewer.lastName}` }],
            reassignedDueToDecline: true,
          },
        },
      });
    }

    await sendInterviewInvitations({
      interviewerName:  `${nextInterviewer.firstName} ${nextInterviewer.lastName}`,
      interviewerEmail: nextInterviewer.email,
      candidateName:    `${interview.application.candidate.firstName} ${interview.application.candidate.lastName}`,
      candidateEmail:   interview.application.candidate.email,
      jobTitle:         interview.application.job.title,
      scheduledAt:      interview.scheduledAt,
      duration:         interview.duration,
      interviewType:    interview.type,
    }).catch((e: unknown) => console.error('[InterviewAgent] Reassign email failed:', e));
  }

  async handleFeedback(
    payload: InterviewFeedbackReceivedPayload & { _agentEventId?: string },
  ): Promise<void> {
    const { orchestrationRunId, interviewId, applicationId } = payload;

    const interview = await prisma.interview.findUnique({
      where: { id: interviewId },
      include: { feedbacks: true },
    });
    if (!interview) return;

    if ((interview.feedbacks?.length ?? 0) === 0) return;

    const awaitStep = await prisma.agentStep.findFirst({
      where: {
        type: { startsWith: 'AWAIT_INTERVIEW_COMPLETION' },
        task: { applicationId, orchestrationRunId },
        status: 'RUNNING',
      },
    });

    if (awaitStep) {
      await prisma.interview.update({ where: { id: interviewId }, data: { status: 'COMPLETED' } });
    }
  }

  private async getStageDecision(
    applicationId: string,
    interviewId: string,
    candidate: { firstName: string; lastName: string },
    jobTitle: string,
    stageName: string,
  ): Promise<string> {
    const interview = await prisma.interview.findUnique({
      where: { id: interviewId },
      include: { feedbacks: true },
    });
    const feedbacks = interview?.feedbacks ?? [];
    if (feedbacks.length === 0) return 'HOLD';

    const summary = feedbacks.map((f) => ({
      recommendation: f.recommendation,
      overallScore: f.overallScore,
      strengths: f.strengths,
      concerns: f.concerns,
    }));

    const raw = await this.callClaude(
      `Based on ${stageName} feedback for ${candidate.firstName} ${candidate.lastName} applying for ${jobTitle}, should we advance to next interview stage?
Feedback: ${JSON.stringify(summary)}
Respond ONLY with valid JSON: {"recommendation":"ADVANCE","summary":"..."}
recommendation: ADVANCE | REJECT`,
      400,
    );
    const result = this.parseJson(raw) as { recommendation?: string };
    return result.recommendation ?? 'HOLD';
  }

  private async sendRejectionIfEnabled(
    candidateName: string,
    candidateEmail: string,
    jobTitle: string,
    candidateSkills: string[],
    debriefOutput: unknown,
  ): Promise<void> {
    const setting = await prisma.systemSettings.findUnique({
      where: { key: 'REJECTION_EMAIL_CONFIG' },
    });
    const config = (setting?.value ?? {}) as { afterInterview?: boolean };
    if (config.afterInterview === false) return;

    const debrief = (debriefOutput ?? {}) as Record<string, unknown>;
    const keyConcerns  = Array.isArray(debrief.keyConcerns)  ? (debrief.keyConcerns  as string[]) : [];
    const keyStrengths = Array.isArray(debrief.keyStrengths) ? (debrief.keyStrengths as string[]) : [];

    const raw = await this.callClaude(
      `Write a personalised rejection for a candidate who interviewed for ${jobTitle}.
Candidate skills: ${candidateSkills.join(', ')}
Interview strengths: ${keyStrengths.join('; ') || 'none noted'}
Interview concerns: ${keyConcerns.join('; ') || 'none noted'}

Respond ONLY with valid JSON:
{
  "personalizedMessage": "2-3 warm sentences acknowledging their effort and the decision",
  "includeLearningPlan": true,
  "learningPlan": {
    "title": "Your Development Path",
    "areas": ["skill gap 1", "skill gap 2"],
    "resources": ["resource or course 1", "resource or course 2"]
  }
}
Only include learningPlan if there are clear skill gaps that would realistically help the candidate in future applications. Set includeLearningPlan to false and use an empty learningPlan if none apply.`,
      600,
    );

    const result = this.parseJson(raw) as {
      personalizedMessage?: string;
      includeLearningPlan?: boolean;
      learningPlan?: { title: string; areas: string[]; resources: string[] };
    };

    await sendRejectionEmail({
      candidateName,
      candidateEmail,
      jobTitle,
      stage: 'INTERVIEW',
      personalizedMessage: result.personalizedMessage,
      learningPlan: result.includeLearningPlan ? result.learningPlan : undefined,
    });
  }

  private async generateDebrief(
    orchestrationRunId: string,
    stepId: string,
    applicationId: string,
    candidate: { firstName: string; lastName: string },
    jobTitle: string,
  ): Promise<void> {
    const interviews = await prisma.interview.findMany({
      where: { applicationId },
      include: { feedbacks: true },
      orderBy: { stageIndex: 'asc' },
    });

    const feedbacks = interviews.flatMap((iv) => iv.feedbacks);

    let debriefOutput: object;

    if (feedbacks.length === 0) {
      debriefOutput = {
        recommendation: 'HOLD',
        summary: 'No interview feedback available.',
        keyStrengths: [],
        keyConcerns: ['No feedback submitted'],
        nextStage: null,
      };
    } else {
      const feedbackSummary = feedbacks.map((f) => ({
        stage:          interviews.find((iv) => iv.feedbacks.some((fb) => fb.id === f.id))?.stageName ?? 'Interview',
        recommendation: f.recommendation,
        overallScore:   f.overallScore,
        strengths:      f.strengths,
        concerns:       f.concerns,
      }));

      const raw = await this.callClaude(
        `Synthesise all interview stage feedback for ${candidate.firstName} ${candidate.lastName} applying for ${jobTitle}.
Feedback: ${JSON.stringify(feedbackSummary)}
Respond ONLY with valid JSON:
{"recommendation":"ADVANCE","consensusScore":0,"summary":"...","keyStrengths":["..."],"keyConcerns":["..."],"nextStage":"OFFER"}
recommendation: ADVANCE | HOLD | REJECT`,
        800,
      );
      debriefOutput = this.parseJson(raw);
    }

    await this.emitStep(orchestrationRunId, stepId, 'COMPLETED', debriefOutput);
  }
}
