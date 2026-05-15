import { Response } from 'express';
import { prisma } from '../app';
import { AuthRequest } from '../middleware/auth.middleware';

export async function listEngagements(req: AuthRequest, res: Response): Promise<void> {
  const { id } = req.params;
  const engagements = await prisma.candidateEngagement.findMany({
    where: { candidateId: id },
    include: { performedBy: { select: { firstName: true, lastName: true, role: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ engagements });
}

export async function createEngagement(req: AuthRequest, res: Response): Promise<void> {
  const { id } = req.params;
  const { type, content, applicationId } = req.body as { type: string; content?: string; applicationId?: string };

  if (!type) { res.status(400).json({ error: 'type is required' }); return; }

  const engagement = await prisma.candidateEngagement.create({
    data: {
      candidateId: id,
      type,
      content,
      applicationId: applicationId ?? null,
      performedById: req.user!.sub,
    },
    include: { performedBy: { select: { firstName: true, lastName: true, role: true } } },
  });

  await prisma.usageEvent.create({
    data: { type: 'CANDIDATE_ENGAGED', entityId: engagement.id, metadata: { engagementType: type } },
  });

  res.status(201).json(engagement);
}

export async function getOnboarding(req: AuthRequest, res: Response): Promise<void> {
  const { id } = req.params;
  const checklist = await prisma.onboardingChecklist.findUnique({
    where: { applicationId: id },
    include: { application: { include: { candidate: { select: { firstName: true, lastName: true } }, job: { select: { title: true } } } } },
  });
  if (!checklist) {
    // Return default checklist structure if not started
    const defaultItems = [
      { label: 'Send offer letter', done: false },
      { label: 'Collect signed documents', done: false },
      { label: 'Set up system access', done: false },
      { label: 'Assign onboarding buddy', done: false },
      { label: 'Schedule orientation', done: false },
      { label: 'Complete background check', done: false },
    ];
    res.json({ applicationId: id, items: defaultItems, exists: false });
    return;
  }
  res.json({ ...checklist, exists: true });
}

export async function upsertOnboarding(req: AuthRequest, res: Response): Promise<void> {
  const { id } = req.params;
  const { items } = req.body as { items: { label: string; done: boolean; doneAt?: string }[] };

  if (!items) { res.status(400).json({ error: 'items is required' }); return; }

  const checklist = await prisma.onboardingChecklist.upsert({
    where: { applicationId: id },
    create: { applicationId: id, items: items as object[] },
    update: { items: items as object[] },
  });

  res.json(checklist);
}

export async function listHiredOnboarding(_req: AuthRequest, res: Response): Promise<void> {
  const hired = await prisma.application.findMany({
    where: { status: 'HIRED' },
    include: {
      candidate: { select: { firstName: true, lastName: true, email: true } },
      job: { select: { title: true } },
      onboarding: true,
    },
    orderBy: { updatedAt: 'desc' },
    take: 50,
  });

  const results = hired.map((app) => {
    const items = (app.onboarding?.items ?? []) as { done: boolean }[];
    const total = items.length;
    const done = items.filter((i) => i.done).length;
    return {
      applicationId: app.id,
      candidate: app.candidate,
      job: app.job,
      progress: total > 0 ? Math.round((done / total) * 100) : 0,
      totalItems: total,
      doneItems: done,
      hasChecklist: !!app.onboarding,
    };
  });

  res.json({ applications: results });
}
