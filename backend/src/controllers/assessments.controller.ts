import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../app';
import { AuthRequest } from '../middleware/auth.middleware';

const CreateTemplateSchema = z.object({
  title: z.string().min(1),
  description: z.string().optional(),
  jobId: z.string().optional(),
  duration: z.number().int().positive(),
  passingScore: z.number().min(0).max(100).default(70),
});

const AddQuestionSchema = z.object({
  question: z.string().min(1),
  type: z.enum(['MCQ', 'TRUE_FALSE', 'CODING']).default('MCQ'),
  options: z.array(z.string()).default([]),
  correctIndex: z.number().int().min(0).optional(),
  explanation: z.string().optional(),
  points: z.number().positive().default(1),
  order: z.number().int().min(0),
  codeStarter: z.string().optional(),
});

const SubmitSchema = z.object({
  answers: z.array(z.object({
    questionId: z.string(),
    selectedIndex: z.number().int().min(0).optional(),
    codeAnswer: z.string().optional(),
  })),
});

// ── Recruiter/Admin ────────────────────────────────────────────────────────────

export async function listTemplates(_req: Request, res: Response): Promise<void> {
  const templates = await prisma.assessmentTemplate.findMany({
    include: {
      job: { select: { title: true } },
      _count: { select: { questions: true, assignments: true } },
      assignments: { select: { score: true, passed: true, status: true } },
    },
    orderBy: { createdAt: 'desc' },
  });

  const enriched = templates.map((t) => {
    const completed = t.assignments.filter((a) => a.status === 'COMPLETED');
    const avgScore = completed.length
      ? Math.round(completed.reduce((s, a) => s + (a.score ?? 0), 0) / completed.length)
      : null;
    const passRate = completed.length
      ? Math.round((completed.filter((a) => a.passed).length / completed.length) * 100)
      : null;
    return { ...t, avgScore, passRate, totalAttempts: completed.length };
  });

  res.json({ templates: enriched });
}

export async function createTemplate(req: AuthRequest, res: Response): Promise<void> {
  const parsed = CreateTemplateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const template = await prisma.assessmentTemplate.create({
    data: { ...parsed.data, createdById: req.user!.sub },
  });
  res.status(201).json({ template });
}

export async function getTemplate(req: AuthRequest, res: Response): Promise<void> {
  const template = await prisma.assessmentTemplate.findUnique({
    where: { id: req.params.id },
    include: {
      job: { select: { title: true } },
      questions: { orderBy: { order: 'asc' } },
    },
  });
  if (!template) {
    res.status(404).json({ error: 'Assessment not found' });
    return;
  }

  // Strip correct answers for candidates
  if (req.user?.role === 'CANDIDATE') {
    const safe = {
      ...template,
      questions: template.questions.map(({ correctIndex: _ci, explanation: _ex, ...q }) => q),
    };
    res.json({ template: safe });
    return;
  }

  res.json({ template });
}

export async function updateTemplate(req: Request, res: Response): Promise<void> {
  const template = await prisma.assessmentTemplate.update({
    where: { id: req.params.id },
    data: req.body,
  });
  res.json({ template });
}

export async function addQuestion(req: Request, res: Response): Promise<void> {
  const parsed = AddQuestionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const question = await prisma.assessmentQuestion.create({
    data: { ...parsed.data, templateId: req.params.id },
  });
  res.status(201).json({ question });
}

export async function deleteQuestion(req: Request, res: Response): Promise<void> {
  await prisma.assessmentQuestion.delete({
    where: { id: req.params.qId },
  });
  res.status(204).send();
}

// ── Candidate ─────────────────────────────────────────────────────────────────

export async function myCandidateAssessments(req: AuthRequest, res: Response): Promise<void> {
  const assessments = await prisma.candidateAssessment.findMany({
    where: {
      application: { candidate: { email: req.user!.email } },
    },
    include: {
      template: {
        select: {
          title: true,
          duration: true,
          passingScore: true,
          description: true,
          _count: { select: { questions: true } },
        },
      },
      application: { include: { job: { select: { title: true } } } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ assessments });
}

export async function startAssessment(req: AuthRequest, res: Response): Promise<void> {
  const ca = await prisma.candidateAssessment.findUnique({
    where: { id: req.params.id },
    include: {
      template: { include: { questions: { orderBy: { order: 'asc' } } } },
      application: { include: { candidate: { select: { email: true } } } },
    },
  });

  if (!ca) {
    res.status(404).json({ error: 'Assessment not found' });
    return;
  }
  if (ca.application.candidate.email !== req.user!.email) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }
  if (ca.status === 'COMPLETED') {
    res.status(400).json({ error: 'Assessment already completed' });
    return;
  }
  if (ca.status === 'EXPIRED') {
    res.status(400).json({ error: 'Assessment has expired' });
    return;
  }

  const updated = await prisma.candidateAssessment.update({
    where: { id: req.params.id },
    data: {
      status: 'IN_PROGRESS',
      startedAt: ca.startedAt ?? new Date(),
    },
  });

  // Return questions without correct answers
  const questions = ca.template.questions.map(({ correctIndex: _ci, explanation: _ex, ...q }) => q);

  res.json({
    assessment: updated,
    template: { title: ca.template.title, duration: ca.template.duration, passingScore: ca.template.passingScore },
    questions,
  });
}

export async function submitAssessment(req: AuthRequest, res: Response): Promise<void> {
  const parsed = SubmitSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }

  const ca = await prisma.candidateAssessment.findUnique({
    where: { id: req.params.id },
    include: {
      template: { include: { questions: true } },
      application: { include: { candidate: { select: { email: true } } } },
    },
  });

  if (!ca) {
    res.status(404).json({ error: 'Assessment not found' });
    return;
  }
  if (ca.application.candidate.email !== req.user!.email) {
    res.status(403).json({ error: 'Forbidden' });
    return;
  }
  if (ca.status === 'COMPLETED') {
    res.status(400).json({ error: 'Already submitted' });
    return;
  }

  const { answers } = parsed.data;
  const questions = ca.template.questions;

  // Only auto-gradeable questions contribute to score
  const gradableQuestions = questions.filter((q) => q.type !== 'CODING');
  const totalPoints = gradableQuestions.reduce((s, q) => s + q.points, 0);

  let earnedPoints = 0;
  const gradedAnswers = answers.map((ans) => {
    const q = questions.find((q) => q.id === ans.questionId);
    if (!q) return { ...ans, isCorrect: null, pointsEarned: 0, correctIndex: null, explanation: null };

    if (q.type === 'CODING') {
      return {
        questionId: ans.questionId,
        codeAnswer: ans.codeAnswer ?? null,
        selectedIndex: null,
        isCorrect: null,
        pointsEarned: 0,
        correctIndex: null,
        explanation: q.explanation ?? null,
      };
    }

    const isCorrect = ans.selectedIndex !== undefined && ans.selectedIndex === q.correctIndex;
    if (isCorrect) earnedPoints += q.points;
    return {
      questionId: ans.questionId,
      selectedIndex: ans.selectedIndex ?? null,
      codeAnswer: null,
      isCorrect,
      pointsEarned: isCorrect ? q.points : 0,
      correctIndex: q.correctIndex ?? null,
      explanation: q.explanation ?? null,
    };
  });

  const score = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
  const passed = score >= ca.template.passingScore;

  // Persist answers and update assessment
  await prisma.$transaction([
    ...answers.map((ans) =>
      prisma.candidateAssessmentAnswer.upsert({
        where: { candidateAssessmentId_questionId: { candidateAssessmentId: ca.id, questionId: ans.questionId } },
        update: { selectedIndex: ans.selectedIndex ?? null, codeAnswer: ans.codeAnswer ?? null },
        create: { candidateAssessmentId: ca.id, questionId: ans.questionId, selectedIndex: ans.selectedIndex ?? null, codeAnswer: ans.codeAnswer ?? null },
      })
    ),
    prisma.candidateAssessment.update({
      where: { id: ca.id },
      data: { status: 'COMPLETED', score, passed, completedAt: new Date() },
    }),
  ]);

  res.json({
    score,
    passed,
    passingScore: ca.template.passingScore,
    totalQuestions: questions.length,
    correctAnswers: gradedAnswers.filter((a) => a.isCorrect === true).length,
    timeTaken: ca.startedAt ? Math.round((Date.now() - ca.startedAt.getTime()) / 1000) : null,
    gradedAnswers,
    questions: questions.map((q) => ({ id: q.id, question: q.question, options: q.options, order: q.order, type: q.type, codeStarter: q.codeStarter })),
  });
}
