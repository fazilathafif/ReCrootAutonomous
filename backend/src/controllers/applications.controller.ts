import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../app';
import { AuthRequest } from '../middleware/auth.middleware';
import { sendWithdrawalNotifications } from '../services/email.service';
import { auditLog } from '../middleware/audit.middleware';
import Anthropic from '@anthropic-ai/sdk';

const CreateApplicationSchema = z.object({
  candidateId: z.string().optional(),
  jobId: z.string(),
  coverLetter: z.string().optional(),
});

export async function listApplications(req: AuthRequest, res: Response): Promise<void> {
  const { jobId, stage, status, limit = '20', offset = '0' } = req.query;
  const applications = await prisma.application.findMany({
    where: {
      ...(jobId ? { jobId: jobId as string } : {}),
      ...(stage ? { stage: stage as any } : {}),
      ...(status ? { status: status as any } : {}),
      ...(req.user?.role === 'CANDIDATE' ? { candidate: { email: req.user.email } } : {}),
    },
    include: {
      candidate: true,
      job: { include: { requisition: { include: { department: true } } } },
      offer: true,
      assessment: { select: { score: true, passed: true, status: true } },
      _count: { select: { interviews: true } },
    },
    take: parseInt(limit as string),
    skip: parseInt(offset as string),
    orderBy: { createdAt: 'desc' },
  });
  res.json({ applications, total: applications.length });
}

export async function getApplication(req: Request, res: Response): Promise<void> {
  const application = await prisma.application.findUnique({
    where: { id: req.params.id },
    include: {
      candidate: true,
      job: { include: { requisition: true } },
      interviews: { include: { feedbacks: true, interviewers: true } },
      offer: true,
      assessment: { select: { score: true, passed: true, status: true } },
    },
  });
  if (!application) {
    res.status(404).json({ error: 'Application not found' });
    return;
  }
  res.json({ application });
}

export async function createApplication(req: AuthRequest, res: Response): Promise<void> {
  const parsed = CreateApplicationSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  let candidateId = parsed.data.candidateId;

  // CANDIDATE role: auto-resolve their candidate record from auth email
  if (req.user?.role === 'CANDIDATE') {
    const candidate = await prisma.candidate.findFirst({ where: { email: req.user.email, tenantId: req.user.tenantId } });
    if (!candidate) {
      res.status(404).json({ error: 'Candidate profile not found. Please complete your profile first.' });
      return;
    }
    candidateId = candidate.id;
  }

  if (!candidateId) {
    res.status(400).json({ error: 'candidateId is required.' });
    return;
  }

  // Prevent duplicate applications
  const existing = await prisma.application.findFirst({
    where: { candidateId, jobId: parsed.data.jobId },
  });
  if (existing) {
    res.status(409).json({ error: 'You have already applied for this position.' });
    return;
  }

  const application = await prisma.application.create({
    data: { candidateId, jobId: parsed.data.jobId, coverLetter: parsed.data.coverLetter, tenantId: req.user!.tenantId },
  });

  // Auto-assign assessment if the job has a published template
  const template = await prisma.assessmentTemplate.findFirst({
    where: { jobId: parsed.data.jobId, status: 'PUBLISHED' },
  });
  if (template) {
    await prisma.candidateAssessment.create({
      data: {
        templateId: template.id,
        applicationId: application.id,
        expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      },
    });
  }

  // AI screening — compare candidate profile vs job requirements
  let aiScreening: any = null;
  if (process.env.ANTHROPIC_API_KEY) {
    try {
      const [candidateProfile, jobDetails] = await Promise.all([
        prisma.candidate.findFirst({ where: { email: req.user!.email, tenantId: req.user!.tenantId } }),
        prisma.job.findUnique({
          where: { id: parsed.data.jobId },
          include: { requisition: true },
        }),
      ]);

      if (candidateProfile && jobDetails) {
        const client = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
        const message = await client.messages.create({
          model: 'claude-haiku-4-5-20251001',
          max_tokens: 1024,
          messages: [{
            role: 'user',
            content: `You are a senior talent advisor. Evaluate this candidate for the job and give honest, constructive feedback.

JOB: ${jobDetails.title}
Requirements: ${jobDetails.requisition?.requirements ?? 'Not specified'}
Description: ${jobDetails.requisition?.description ?? 'Not specified'}

CANDIDATE:
- Current Title: ${candidateProfile.currentTitle ?? 'Not specified'}
- Years of Experience: ${candidateProfile.yearsOfExp ?? 'Not specified'}
- Skills: ${candidateProfile.skills.join(', ') || 'Not specified'}
- Current Company: ${candidateProfile.currentCompany ?? 'Not specified'}

Return ONLY a valid JSON object:
{
  "score": <0-100 match score>,
  "suitable": <true/false>,
  "strengths": ["<specific strength 1>", "<specific strength 2>"],
  "gaps": ["<specific gap 1>", "<specific gap 2>", "<specific gap 3>"],
  "recommendation": "<1-2 sentence honest assessment of fit>",
  "learningPaths": ["<specific course/cert/skill to address gap 1>", "<specific course/cert/skill to address gap 2>"]
}`,
          }],
        });

        const rawText = (message.content[0] as any).text.trim();
        const start = rawText.indexOf('{');
        const end = rawText.lastIndexOf('}');
        aiScreening = JSON.parse(rawText.slice(start, end + 1));

        // Persist the AI score on the application
        if (aiScreening?.score != null) {
          await prisma.application.update({
            where: { id: application.id },
            data: { aiScore: aiScreening.score },
          });
        }
      }
    } catch {
      // AI screening failure is non-fatal — application was created successfully
    }
  }

  res.status(201).json({ application, aiScreening });
}

export async function updateStage(req: AuthRequest, res: Response): Promise<void> {
  const { stage } = req.body;
  const application = await prisma.application.update({
    where: { id: req.params.id },
    data: { stage },
  });
  res.json({ application });
}

export async function updateStatus(req: AuthRequest, res: Response): Promise<void> {
  const { status, rejectionReason } = req.body;
  const application = await prisma.application.update({
    where: { id: req.params.id },
    data: {
      status,
      ...(status === 'REJECTED' && rejectionReason ? { rejectionReason } : {}),
    },
  });
  res.json({ application });
}

export async function withdrawApplication(req: AuthRequest, res: Response): Promise<void> {
  const { id } = req.params;
  const { reason } = req.body;

  if (!reason?.trim()) {
    res.status(400).json({ error: 'A withdrawal reason is required.' });
    return;
  }

  // Load the application with all stakeholder data needed for notifications
  const application = await prisma.application.findUnique({
    where: { id },
    include: {
      candidate: true,
      job: {
        include: {
          requisition: {
            include: {
              createdBy: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
              approvedBy: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
            },
          },
        },
      },
      interviews: {
        include: {
          interviewers: { select: { id: true, firstName: true, lastName: true, email: true, role: true } },
        },
      },
    },
  });

  if (!application) {
    res.status(404).json({ error: 'Application not found.' });
    return;
  }

  // Verify the requesting user is the candidate who owns this application
  if (application.candidate.email !== req.user?.email) {
    res.status(403).json({ error: 'You can only withdraw your own applications.' });
    return;
  }

  if (application.status === 'WITHDRAWN') {
    res.status(400).json({ error: 'This application has already been withdrawn.' });
    return;
  }

  // Persist
  const updated = await prisma.application.update({
    where: { id },
    data: { status: 'WITHDRAWN', withdrawalReason: reason.trim() },
  });

  // Collect unique stakeholders (recruiter who created req + hiring manager who approved + all interviewers)
  const seen = new Set<string>();
  const stakeholders: { name: string; email: string; role: string }[] = [];

  function addStakeholder(u: { id: string; firstName: string; lastName: string; email: string; role: string } | null | undefined) {
    if (!u || seen.has(u.id)) return;
    seen.add(u.id);
    stakeholders.push({ name: `${u.firstName} ${u.lastName}`, email: u.email, role: u.role });
  }

  addStakeholder(application.job.requisition?.createdBy ?? null);
  addStakeholder(application.job.requisition?.approvedBy ?? null);
  for (const interview of application.interviews) {
    for (const interviewer of interview.interviewers) {
      addStakeholder(interviewer as any);
    }
  }

  // Fire-and-forget — don't let email failure block the API response
  sendWithdrawalNotifications({
    candidateName: `${application.candidate.firstName} ${application.candidate.lastName}`,
    candidateEmail: application.candidate.email,
    jobTitle: application.job.title,
    stage: application.stage,
    reason: reason.trim(),
    stakeholders,
  }).catch((err) => console.error('[email] withdrawal notification failed:', err));

  res.json({ application: updated, notified: stakeholders.length });
}

// ── Candidate: AI-powered status insight ─────────────────────────────────────

export async function statusInsight(req: AuthRequest, res: Response): Promise<void> {
  const { id } = req.params;

  const application = await prisma.application.findUnique({
    where: { id },
    include: {
      candidate: true,
      job: { select: { title: true } },
      interviews: { orderBy: { scheduledAt: 'desc' }, take: 3 },
      assessment: { include: { template: { select: { title: true } } } },
    },
  });

  if (!application) { res.status(404).json({ error: 'Application not found.' }); return; }
  if (application.candidate.email !== req.user?.email) { res.status(403).json({ error: 'Forbidden.' }); return; }

  const stageLabels: Record<string, string> = {
    APPLIED: 'Application submitted', SCREENING: 'Under review',
    PHONE_SCREEN: 'Phone screen', TECHNICAL_SCREEN: 'Technical interview',
    FIRST_ROUND: 'First round interviews', SECOND_ROUND: 'Second round interviews',
    FINAL_ROUND: 'Final round', OFFER: 'Offer extended', HIRED: 'Hired',
  };

  const assessmentLine = application.assessment
    ? `Assessment "${application.assessment.template?.title}": ${application.assessment.status}${application.assessment.score !== null ? `, score ${application.assessment.score}%` : ''}`
    : 'No assessment assigned';

  const prompt = `You are a friendly hiring advisor helping a job candidate understand their application.

Job: ${application.job.title}
Stage: ${stageLabels[application.stage] ?? application.stage}
Status: ${application.status}
Interviews completed: ${application.interviews.length}
${assessmentLine}

Write a concise, warm status update (2–3 sentences). Then provide exactly 3 specific, actionable tips for this stage. Respond ONLY with valid JSON in this format:
{"message":"...","tips":["tip1","tip2","tip3"]}`;

  try {
    const client = new Anthropic();
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 512,
      messages: [{ role: 'user', content: prompt }],
    });

    const raw = (response.content[0] as any).text.trim();
    const jsonMatch = raw.match(/\{[\s\S]*\}/);
    const parsed = jsonMatch ? JSON.parse(jsonMatch[0]) : { message: raw, tips: [] };
    res.json({ message: parsed.message ?? raw, tips: parsed.tips ?? [] });
  } catch {
    res.status(500).json({ error: 'AI insight temporarily unavailable.' });
  }
}

// ── HR Admin: Overrule AI / assessment and advance stage ──────────────────────

export async function overruleApplication(req: AuthRequest, res: Response): Promise<void> {
  const { id } = req.params;
  const { note, stage, status } = req.body;

  if (!stage && !status) {
    res.status(400).json({ error: 'Provide at least a stage or status to advance to.' });
    return;
  }

  const application = await prisma.application.findUnique({ where: { id } });
  if (!application) {
    res.status(404).json({ error: 'Application not found.' });
    return;
  }

  const updated = await prisma.application.update({
    where: { id },
    data: {
      ...(stage ? { stage } : {}),
      ...(status ? { status } : {}),
      hrNote: note?.trim() || null,
      hrOverruledAt: new Date(),
    },
    include: {
      candidate: true,
      job: { select: { title: true } },
      assessment: { select: { id: true, status: true, score: true, passed: true } },
    },
  });

  res.json({ application: updated });
}

// ── HR Admin: Reassign (reset) a failed/completed assessment ─────────────────

export async function reassignAssessment(req: AuthRequest, res: Response): Promise<void> {
  const { id } = req.params;

  const application = await prisma.application.findUnique({
    where: { id },
    include: { assessment: true },
  });

  if (!application) {
    res.status(404).json({ error: 'Application not found.' });
    return;
  }
  if (!application.assessment) {
    res.status(400).json({ error: 'No assessment is linked to this application.' });
    return;
  }

  const assessmentId = application.assessment.id;

  // Delete old answers then reset the assessment
  await prisma.$transaction([
    prisma.candidateAssessmentAnswer.deleteMany({ where: { candidateAssessmentId: assessmentId } }),
    prisma.candidateAssessment.update({
      where: { id: assessmentId },
      data: {
        status: 'PENDING',
        score: null,
        passed: null,
        startedAt: null,
        completedAt: null,
      },
    }),
  ]);

  const assessment = await prisma.candidateAssessment.findUnique({ where: { id: assessmentId } });
  res.json({ assessment });
}

// ── Feature 2: AI Authenticity Score ─────────────────────────────────────────

export async function checkAuthenticity(req: AuthRequest, res: Response): Promise<void> {
  const { id } = req.params;

  const application = await prisma.application.findUnique({
    where: { id },
    include: {
      candidate: { select: { firstName: true, lastName: true, skills: true, yearsOfExp: true, currentTitle: true, currentCompany: true, resumeUrl: true } },
      job: { include: { requisition: { select: { requirements: true, description: true } } } },
    },
  });
  if (!application) { res.status(404).json({ error: 'Application not found.' }); return; }

  // Return cached result if checked within 7 days
  if (application.authenticityCheckedAt) {
    const ageMs = Date.now() - application.authenticityCheckedAt.getTime();
    if (ageMs < 7 * 86400000) {
      res.json({
        score: application.authenticityScore,
        flags: application.authenticityFlags,
        cached: true,
      });
      return;
    }
  }

  const candidate = application.candidate;
  const jdRequirements = application.job.requisition?.requirements ?? '';

  const prompt = `You are a talent fraud analyst. Analyse this resume/application for authenticity signals.

Candidate: ${candidate.firstName} ${candidate.lastName}
Title: ${candidate.currentTitle ?? 'N/A'}, Company: ${candidate.currentCompany ?? 'N/A'}
Years of Exp: ${candidate.yearsOfExp ?? 'N/A'}
Skills: ${candidate.skills.join(', ') || 'N/A'}
Cover Letter: ${application.coverLetter?.slice(0, 800) ?? 'N/A'}
Job Requirements: ${jdRequirements.slice(0, 500)}

Check for:
1. Over-optimised keyword stuffing that exactly mirrors the JD
2. Suspiciously uniform sentence structure (AI writing patterns)
3. Claims inconsistent with stated experience
4. Employment gaps or overlaps
5. Generic, non-specific accomplishments

Respond ONLY with valid JSON:
{"score":85,"flags":["..."],"verdict":"LIKELY_AUTHENTIC","summary":"..."}
- score: 0–100 (higher = more authentic)
- verdict: "LIKELY_AUTHENTIC" | "MIXED_SIGNALS" | "HIGH_RISK"
- flags: array of specific concerns (empty array if none)
- summary: 1–2 sentences`;

  try {
    const client = new Anthropic();
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 600,
      messages: [{ role: 'user', content: prompt }],
    });
    const raw = (response.content[0] as { text: string }).text.trim();
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) { res.status(500).json({ error: 'AI response malformed.' }); return; }

    const parsed = JSON.parse(m[0]) as { score: number; flags: string[]; verdict: string; summary: string };

    await prisma.application.update({
      where: { id },
      data: {
        authenticityScore: parsed.score,
        authenticityFlags: parsed.flags,
        authenticityCheckedAt: new Date(),
      },
    });

    await auditLog('AUTHENTICITY_CHECKED', 'Application', id, {
      performedById: req.user!.sub,
      performedByRole: req.user!.role,
      aiModel: 'claude-haiku-4-5-20251001',
      explanation: parsed.summary,
      outputSnapshot: { score: parsed.score, verdict: parsed.verdict },
    });

    res.json({ score: parsed.score, flags: parsed.flags, verdict: parsed.verdict, summary: parsed.summary, cached: false });
  } catch {
    res.status(500).json({ error: 'Authenticity check temporarily unavailable.' });
  }
}

// ── Feature 4: Predictive Hiring Success Engine ───────────────────────────────

export async function predictSuccess(req: AuthRequest, res: Response): Promise<void> {
  const { id } = req.params;

  const application = await prisma.application.findUnique({
    where: { id },
    include: {
      candidate: { select: { skills: true, yearsOfExp: true, source: true, currentTitle: true } },
      job: { include: { requisition: { select: { requirements: true, minSalary: true, maxSalary: true, department: { select: { name: true } } } } } },
      assessment: { select: { score: true, passed: true } },
      interviews: { include: { feedbacks: { select: { overallScore: true, recommendation: true } } } },
    },
  });
  if (!application) { res.status(404).json({ error: 'Application not found.' }); return; }

  // Return cached if checked within 24h
  if (application.successCheckedAt) {
    const ageMs = Date.now() - application.successCheckedAt.getTime();
    if (ageMs < 86400000) {
      res.json({
        successScore: application.successScore,
        factors: application.successFactors,
        cached: true,
      });
      return;
    }
  }

  // Fetch historical hired applications for the same department
  const deptName = application.job.requisition?.department?.name;
  const historicalHired = deptName ? await prisma.application.findMany({
    where: { status: 'HIRED', job: { requisition: { department: { name: deptName } } } },
    select: { aiScore: true, createdAt: true, updatedAt: true },
    take: 50,
  }) : [];

  const avgHistoricalScore = historicalHired.length > 0
    ? historicalHired.reduce((s, h) => s + (h.aiScore ?? 70), 0) / historicalHired.length
    : 70;

  const feedbackScores = application.interviews.flatMap((iv) => iv.feedbacks.map((f) => f.overallScore));
  const avgInterviewScore = feedbackScores.length > 0
    ? feedbackScores.reduce((a, b) => a + b, 0) / feedbackScores.length
    : null;

  const prompt = `You are a predictive hiring analyst. Predict whether this candidate will succeed in the role long-term.

Candidate:
- Skills: ${application.candidate.skills.join(', ') || 'N/A'}
- Years of Experience: ${application.candidate.yearsOfExp ?? 'N/A'}
- Source: ${application.candidate.source}
- Current Title: ${application.candidate.currentTitle ?? 'N/A'}
- AI Match Score: ${application.aiScore ?? 'N/A'}
- Assessment Score: ${application.assessment?.score ?? 'N/A'} (${application.assessment?.passed ? 'passed' : application.assessment ? 'failed' : 'not taken'})
- Average Interview Score: ${avgInterviewScore?.toFixed(1) ?? 'N/A'}

Role Requirements: ${(application.job.requisition?.requirements ?? '').slice(0, 500)}
Department: ${deptName ?? 'N/A'}
Historical avg score of hires in this dept: ${avgHistoricalScore.toFixed(1)}

Respond ONLY with valid JSON:
{
  "successScore": 78,
  "positiveFactors": ["..."],
  "riskFactors": ["..."],
  "recommendation": "STRONG_HIRE"
}
- successScore: 0–100
- recommendation: "STRONG_HIRE" | "HIRE" | "CONDITIONAL" | "PASS"
- positiveFactors: 2–4 items
- riskFactors: 1–3 items (empty array if none)`;

  try {
    const client = new Anthropic();
    const response = await client.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 600,
      messages: [{ role: 'user', content: prompt }],
    });
    const raw = (response.content[0] as { text: string }).text.trim();
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) { res.status(500).json({ error: 'AI response malformed.' }); return; }

    const parsed = JSON.parse(m[0]) as {
      successScore: number;
      positiveFactors: string[];
      riskFactors: string[];
      recommendation: string;
    };

    await prisma.application.update({
      where: { id },
      data: {
        successScore: parsed.successScore,
        successFactors: { positiveFactors: parsed.positiveFactors, riskFactors: parsed.riskFactors },
        successCheckedAt: new Date(),
      },
    });

    await auditLog('SUCCESS_PREDICTED', 'Application', id, {
      performedById: req.user!.sub,
      performedByRole: req.user!.role,
      aiModel: 'claude-haiku-4-5-20251001',
      outputSnapshot: { successScore: parsed.successScore, recommendation: parsed.recommendation },
    });

    await prisma.usageEvent.create({
      data: { type: 'AI_SCREEN', entityId: id, metadata: { feature: 'success_prediction' } },
    });

    res.json({
      successScore: parsed.successScore,
      positiveFactors: parsed.positiveFactors,
      riskFactors: parsed.riskFactors,
      recommendation: parsed.recommendation,
      cached: false,
    });
  } catch {
    res.status(500).json({ error: 'Success prediction temporarily unavailable.' });
  }
}
