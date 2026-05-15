import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../app';
import { AuthRequest } from '../middleware/auth.middleware';
import Anthropic from '@anthropic-ai/sdk';
import { publishEvent } from '../events/event.bus';

const CreateInterviewSchema = z.object({
  applicationId: z.string(),
  type: z.enum(['PHONE_SCREEN', 'VIDEO', 'TECHNICAL', 'BEHAVIORAL', 'PANEL', 'ONSITE']),
  scheduledAt: z.string(),
  duration: z.number().int().positive(),
  location: z.string().optional(),
  meetingUrl: z.string().url().optional(),
  interviewerIds: z.array(z.string()).default([]),
});

const FeedbackSchema = z.object({
  recommendation: z.enum(['STRONG_YES', 'YES', 'NEUTRAL', 'NO', 'STRONG_NO']),
  overallScore: z.number().min(1).max(5),
  skillScores: z.record(z.number()).default({}),
  strengths: z.string().optional(),
  concerns: z.string().optional(),
  notes: z.string().optional(),
});

const RescheduleRequestSchema = z.object({
  reason: z.string().min(10, 'Please provide a reason (at least 10 characters).'),
  preferredTimes: z.array(z.string()).optional(),
});

export async function listInterviews(req: AuthRequest, res: Response): Promise<void> {
  const { status, from, to, applicationId } = req.query;
  const interviews = await prisma.interview.findMany({
    where: {
      ...(status ? { status: status as never } : {}),
      ...(applicationId ? { applicationId: applicationId as string } : {}),
      ...(req.user?.role === 'INTERVIEWER'
        ? { interviewers: { some: { id: req.user.sub } } }
        : {}),
      ...(req.user?.role === 'CANDIDATE'
        ? { application: { candidate: { email: req.user!.email } } }
        : {}),
      ...(from || to
        ? {
            scheduledAt: {
              ...(from ? { gte: new Date(from as string) } : {}),
              ...(to ? { lte: new Date(to as string) } : {}),
            },
          }
        : {}),
    },
    include: {
      application: { include: { candidate: true, job: true } },
      interviewers: { select: { id: true, firstName: true, lastName: true, email: true } },
      feedbacks: true,
    },
    orderBy: { scheduledAt: 'asc' },
  });
  res.json({ interviews });
}

export async function createInterview(req: AuthRequest, res: Response): Promise<void> {
  const parsed = CreateInterviewSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const { interviewerIds, ...data } = parsed.data;
  const application = await prisma.application.findUnique({ where: { id: data.applicationId }, select: { tenantId: true } });
  if (!application) { res.status(404).json({ error: 'Application not found' }); return; }
  const interview = await prisma.interview.create({
    data: {
      ...data,
      scheduledAt: new Date(data.scheduledAt),
      tenantId: application.tenantId,
      interviewers: { connect: interviewerIds.map((id) => ({ id })) },
    },
  });
  res.status(201).json({ interview });
}

export async function updateInterview(req: Request, res: Response): Promise<void> {
  const interview = await prisma.interview.update({
    where: { id: req.params.id },
    data: req.body,
  });
  res.json({ interview });
}

export async function submitFeedback(req: AuthRequest, res: Response): Promise<void> {
  const parsed = FeedbackSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const feedback = await prisma.interviewFeedback.create({
    data: {
      ...parsed.data,
      interviewId: req.params.id,
      interviewerId: req.user!.sub,
    },
  });

  // Emit domain event so InterviewAgent can trigger debrief
  const interview = await prisma.interview.findUnique({
    where: { id: req.params.id },
    select: { id: true, applicationId: true },
  });
  if (interview) {
    // Mark interview COMPLETED so InterviewAgent polling exits and feedback page shows it
    await prisma.interview.update({
      where: { id: req.params.id },
      data: { status: 'COMPLETED' },
    });

    const agentTask = await prisma.agentTask.findFirst({
      where: { applicationId: interview.applicationId, agentType: 'INTERVIEW', orchestrationRunId: { not: null } },
      select: { orchestrationRunId: true },
    });
    if (agentTask?.orchestrationRunId) {
      await publishEvent('INTERVIEW_FEEDBACK_RECEIVED', {
        orchestrationRunId: agentTask.orchestrationRunId,
        interviewId: interview.id,
        applicationId: interview.applicationId,
        interviewerId: req.user!.sub,
      }).catch(() => {/* non-fatal */});
    }
  }

  res.status(201).json({ feedback });
}

export async function requestReschedule(req: AuthRequest, res: Response): Promise<void> {
  const parsed = RescheduleRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  // Verify the interview belongs to this candidate
  const interview = await prisma.interview.findUnique({
    where: { id: req.params.id },
    include: { application: { include: { candidate: true } } },
  });

  if (!interview) {
    res.status(404).json({ error: 'Interview not found.' });
    return;
  }

  if (interview.application.candidate.email !== req.user!.email) {
    res.status(403).json({ error: 'You can only request reschedule for your own interviews.' });
    return;
  }

  if (interview.status !== 'SCHEDULED') {
    res.status(400).json({ error: 'Only scheduled interviews can be rescheduled.' });
    return;
  }

  const updated = await prisma.interview.update({
    where: { id: req.params.id },
    data: {
      status: 'RESCHEDULE_REQUESTED',
      rescheduleReason: parsed.data.reason,
      rescheduleRequestedAt: new Date(),
    },
    include: {
      application: { include: { candidate: true, job: true } },
      interviewers: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
  });

  res.json({ interview: updated });
}

// ── HR/Recruiter: Generate AI coaching feedback for candidate ─────────────────

export async function generateAiFeedback(req: AuthRequest, res: Response): Promise<void> {
  const { id } = req.params;

  const interview = await prisma.interview.findUnique({
    where: { id },
    include: {
      application: {
        include: {
          candidate: { select: { firstName: true, lastName: true, skills: true, yearsOfExp: true, currentTitle: true } },
          job: { select: { title: true } },
        },
      },
      feedbacks: { select: { overallScore: true, strengths: true, concerns: true, recommendation: true } },
    },
  });

  if (!interview) { res.status(404).json({ error: 'Interview not found.' }); return; }

  const fb = interview.feedbacks[0];
  if (!fb) { res.status(400).json({ error: 'No interviewer feedback yet — generate AI feedback after feedback is submitted.' }); return; }

  const candidate = interview.application.candidate;
  const jobTitle = interview.application.job?.title ?? 'Unknown role';

  const prompt = `You are a supportive career coach. A candidate just completed an interview and their interviewer left the following feedback. Write a constructive, encouraging message for the candidate that helps them understand their performance and improve.

Role interviewed for: ${jobTitle}
Candidate: ${candidate.currentTitle ?? 'Professional'}, ${candidate.yearsOfExp ?? 0} years exp
Interview type: ${interview.type}
Interviewer score: ${fb.overallScore}/5
Interviewer recommendation: ${fb.recommendation}
Strengths noted: ${fb.strengths ?? 'None noted'}
Areas for improvement: ${fb.concerns ?? 'None noted'}

Write a 3–4 sentence personalised coaching message that:
1. Acknowledges their strengths positively
2. Frames improvement areas as growth opportunities
3. Ends with a specific, actionable next step

Respond with ONLY the coaching message text.`;

  try {
    const client = new Anthropic();
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 400,
      messages: [{ role: 'user', content: prompt }],
    });

    const feedbackText = (response.content[0] as any).text.trim();
    const updated = await prisma.interview.update({
      where: { id },
      data: { candidateAiFeedback: feedbackText },
    });

    res.json({ interview: updated, feedback: feedbackText });
  } catch {
    res.status(500).json({ error: 'AI feedback generation temporarily unavailable.' });
  }
}


// GET /api/interviews/:id
export async function getInterview(req: AuthRequest, res: Response): Promise<void> {
  const interview = await prisma.interview.findUnique({
    where: { id: req.params.id },
    include: {
      application: {
        include: {
          candidate: {
            select: {
              id: true, firstName: true, lastName: true, email: true,
              phone: true, linkedinUrl: true, portfolioUrl: true, resumeUrl: true,
              skills: true, yearsOfExp: true, currentTitle: true, currentCompany: true,
              expectedSalary: true, aiScore: true,
            },
          },
          job: { select: { title: true } },
        },
      },
      interviewers: { select: { id: true, firstName: true, lastName: true, email: true } },
      feedbacks: true,
    },
  });
  if (!interview) { res.status(404).json({ error: 'Interview not found.' }); return; }

  if (req.user!.role === 'INTERVIEWER') {
    const isAssigned = interview.interviewers.some((iv) => iv.id === req.user!.sub);
    if (!isAssigned) { res.status(403).json({ error: 'Access denied.' }); return; }
  }

  res.json({ interview });
}

// POST /api/interviews/:id/decline  (INTERVIEWER only)
export async function declineInterview(req: AuthRequest, res: Response): Promise<void> {
  const { reason } = req.body as { reason?: string };
  if (!reason?.trim()) { res.status(400).json({ error: 'reason is required' }); return; }

  const interview = await prisma.interview.findUnique({
    where: { id: req.params.id },
    include: { interviewers: { select: { id: true } } },
  });
  if (!interview) { res.status(404).json({ error: 'Interview not found.' }); return; }

  const isAssigned = interview.interviewers.some((iv) => iv.id === req.user!.sub);
  if (!isAssigned) { res.status(403).json({ error: 'You are not assigned to this interview.' }); return; }
  if (interview.status !== 'SCHEDULED') {
    res.status(400).json({ error: 'Only SCHEDULED interviews can be declined.' }); return;
  }

  await prisma.interview.update({
    where: { id: req.params.id },
    data: { status: 'DECLINED' as never, declineReason: reason },
  });

  const agentTask = await prisma.agentTask.findFirst({
    where: { applicationId: interview.applicationId, agentType: 'INTERVIEW', orchestrationRunId: { not: null } },
    select: { orchestrationRunId: true },
  });
  if (agentTask?.orchestrationRunId) {
    await publishEvent('INTERVIEWER_DECLINED', {
      orchestrationRunId: agentTask.orchestrationRunId,
      interviewId: interview.id,
      applicationId: interview.applicationId,
      declinedByUserId: req.user!.sub,
    }).catch(() => {/* non-fatal */});
  }

  res.json({ message: 'Interview declined. The system will reassign to another interviewer.' });
}

const InterviewerRescheduleSchema = z.object({
  reason: z.string().min(10, 'Please provide a reason (at least 10 characters).'),
  preferredTimes: z.array(z.string()).optional(),
});

// POST /api/interviews/:id/interviewer-reschedule-request  (INTERVIEWER only)
export async function interviewerRescheduleRequest(req: AuthRequest, res: Response): Promise<void> {
  const parsed = InterviewerRescheduleSchema.safeParse(req.body);
  if (!parsed.success) { res.status(400).json({ error: parsed.error.flatten() }); return; }

  const interview = await prisma.interview.findUnique({
    where: { id: req.params.id },
    include: { interviewers: { select: { id: true } } },
  });
  if (!interview) { res.status(404).json({ error: 'Interview not found.' }); return; }

  const isAssigned = interview.interviewers.some((iv) => iv.id === req.user!.sub);
  if (!isAssigned) { res.status(403).json({ error: 'You are not assigned to this interview.' }); return; }
  if (interview.status !== 'SCHEDULED') {
    res.status(400).json({ error: 'Only SCHEDULED interviews can be rescheduled.' }); return;
  }

  const updated = await prisma.interview.update({
    where: { id: req.params.id },
    data: {
      status: 'RESCHEDULE_REQUESTED',
      rescheduleReason: parsed.data.reason,
      rescheduleRequestedAt: new Date(),
    },
    include: {
      application: { include: { candidate: true, job: true } },
      interviewers: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
  });

  res.json({ interview: updated });
}
export async function overrideInterview(req: AuthRequest, res: Response): Promise<void> {
  const { id } = req.params;
  const { reason, newScheduledAt, newInterviewerId } = req.body as {
    reason: string;
    newScheduledAt?: string;
    newInterviewerId?: string;
  };

  if (!reason?.trim()) {
    res.status(400).json({ error: 'reason is required for audit purposes' });
    return;
  }

  const interview = await prisma.interview.findUnique({
    where: { id },
    include: {
      interviewers: { select: { id: true, firstName: true, lastName: true, email: true } },
      application: {
        include: {
          candidate: { select: { firstName: true, lastName: true, email: true } },
          job: { select: { title: true } },
        },
      },
    },
  });

  if (!interview) {
    res.status(404).json({ error: 'Interview not found' });
    return;
  }

  const oldScheduledAt     = interview.scheduledAt;
  const oldInterviewerIds  = interview.interviewers.map((u) => u.id);

  // Build update payload
  type InterviewUpdateData = {
    scheduledAt?: Date;
    interviewers?: { set: Array<{ id: string }>; connect?: { id: string } };
  };
  const updateData: InterviewUpdateData = {};
  if (newScheduledAt) updateData.scheduledAt = new Date(newScheduledAt);
  if (newInterviewerId) {
    updateData.interviewers = { set: [], connect: { id: newInterviewerId } };
  }

  const updated = await prisma.interview.update({
    where: { id },
    data: updateData,
    include: {
      interviewers: { select: { id: true, firstName: true, lastName: true, email: true } },
    },
  });

  // Update RUNNING AWAIT_INTERVIEW_COMPLETION step output with new info
  const awaitStep = await prisma.agentStep.findFirst({
    where: {
      type: { startsWith: 'AWAIT_INTERVIEW_COMPLETION' },
      status: 'RUNNING',
      task: { applicationId: interview.applicationId },
    },
  });

  if (awaitStep) {
    const currentOutput = (awaitStep.output ?? {}) as Record<string, unknown>;
    await prisma.agentStep.update({
      where: { id: awaitStep.id },
      data: {
        output: {
          ...currentOutput,
          scheduledAt: (updateData.scheduledAt ?? oldScheduledAt).toISOString(),
          interviewers: updated.interviewers.map((u) => ({
            id: u.id,
            name: `${u.firstName} ${u.lastName}`,
          })),
          hrOverride: { reason, overriddenByUserId: req.user!.sub, at: new Date().toISOString() },
        },
      },
    });
  }

  // Re-send invitation emails if interviewer changed
  if (newInterviewerId && updated.interviewers.length > 0) {
    const newInterviewer = updated.interviewers[0];
    const { auditLog } = await import('../middleware/audit.middleware');
    const { sendInterviewInvitations } = await import('../services/email.service');

    await sendInterviewInvitations({
      interviewerName:  `${newInterviewer.firstName} ${newInterviewer.lastName}`,
      interviewerEmail: newInterviewer.email,
      candidateName:    `${interview.application.candidate.firstName} ${interview.application.candidate.lastName}`,
      candidateEmail:   interview.application.candidate.email,
      jobTitle:         interview.application.job.title,
      scheduledAt:      updateData.scheduledAt ?? oldScheduledAt,
      duration:         interview.duration,
      interviewType:    interview.type,
    }).catch((e: unknown) => console.error('[overrideInterview] Email failed:', e));

    await auditLog('HR_INTERVIEW_SCHEDULE_OVERRIDE', 'Interview', id, {
      performedById:   req.user!.sub,
      performedByRole: req.user!.role,
      explanation:     reason,
      inputSnapshot:   {
        oldScheduledAt: oldScheduledAt.toISOString(),
        newScheduledAt: (updateData.scheduledAt ?? oldScheduledAt).toISOString(),
        oldInterviewerIds,
        newInterviewerId,
      },
    });
  } else {
    const { auditLog } = await import('../middleware/audit.middleware');
    await auditLog('HR_INTERVIEW_SCHEDULE_OVERRIDE', 'Interview', id, {
      performedById:   req.user!.sub,
      performedByRole: req.user!.role,
      explanation:     reason,
      inputSnapshot:   {
        oldScheduledAt: oldScheduledAt.toISOString(),
        newScheduledAt: (updateData.scheduledAt ?? oldScheduledAt).toISOString(),
        oldInterviewerIds,
        newInterviewerId: null,
      },
    });
  }

  res.json({ interview: updated });
}
