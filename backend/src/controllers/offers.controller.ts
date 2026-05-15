import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../app';
import { AuthRequest } from '../middleware/auth.middleware';
import { publishEvent } from '../events/event.bus';

const CreateOfferSchema = z.object({
  applicationId: z.string(),
  baseSalary: z.number().positive(),
  bonus: z.number().optional(),
  equity: z.number().optional(),
  startDate: z.string().optional(),
  expiresAt: z.string().optional(),
  notes: z.string().optional(),
});

export async function listOffers(req: Request, res: Response): Promise<void> {
  const { status } = req.query;
  const offers = await prisma.offer.findMany({
    where: status ? { status: status as any } : {},
    include: { application: { include: { candidate: true, job: true } }, createdBy: { select: { firstName: true, lastName: true } } },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ offers });
}

export async function createOffer(req: AuthRequest, res: Response): Promise<void> {
  const parsed = CreateOfferSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const { startDate, expiresAt, ...rest } = parsed.data;
  const offer = await prisma.offer.create({
    data: {
      ...rest,
      ...(startDate ? { startDate: new Date(startDate) } : {}),
      ...(expiresAt ? { expiresAt: new Date(expiresAt) } : {}),
      createdById: req.user!.sub,
      tenantId: req.user!.tenantId,
    },
  });
  res.status(201).json({ offer });
}

export async function updateOffer(req: Request, res: Response): Promise<void> {
  const offer = await prisma.offer.update({ where: { id: req.params.id }, data: req.body });
  res.json({ offer });
}

export async function sendOffer(req: Request, res: Response): Promise<void> {
  const offer = await prisma.offer.update({
    where: { id: req.params.id },
    data: { status: 'SENT' },
  });
  res.json({ offer });
}

export async function acceptOffer(req: AuthRequest, res: Response): Promise<void> {
  const { signature } = req.body;
  if (!signature?.trim()) {
    res.status(400).json({ error: 'A digital signature (your full name) is required to accept.' });
    return;
  }

  const offer = await prisma.offer.findUnique({
    where: { id: req.params.id },
    include: { application: { include: { candidate: { select: { id: true, email: true } } } } },
  });

  if (!offer) {
    res.status(404).json({ error: 'Offer not found.' });
    return;
  }
  if (offer.application.candidate.email !== req.user!.email) {
    res.status(403).json({ error: 'Forbidden.' });
    return;
  }
  if (offer.status === 'ACCEPTED') {
    res.status(400).json({ error: 'Offer already accepted.' });
    return;
  }
  if (!['SENT', 'REVISION_REQUESTED'].includes(offer.status)) {
    res.status(400).json({ error: 'Offer cannot be accepted in its current state.' });
    return;
  }

  // Prevent accepting a second offer — one accepted offer per candidate across all applications
  const alreadyAccepted = await prisma.offer.findFirst({
    where: {
      id: { not: offer.id },
      status: 'ACCEPTED',
      application: { candidateId: offer.application.candidate.id },
    },
  });
  if (alreadyAccepted) {
    res.status(409).json({ error: 'You have already accepted an offer. A candidate may only accept one offer.' });
    return;
  }

  const [updated] = await prisma.$transaction([
    prisma.offer.update({
      where: { id: offer.id },
      data: { status: 'ACCEPTED', candidateSignature: signature.trim(), signedAt: new Date() },
    }),
    prisma.application.update({
      where: { id: offer.applicationId },
      data: { status: 'HIRED', stage: 'HIRED' },
    }),
  ]);

  // Emit event for OnboardingAgent
  const agentTask = await prisma.agentTask.findFirst({
    where: { applicationId: offer.applicationId, agentType: 'OFFER', orchestrationRunId: { not: null } },
    select: { orchestrationRunId: true },
  });
  if (agentTask?.orchestrationRunId) {
    await publishEvent('OFFER_ACCEPTED', {
      orchestrationRunId: agentTask.orchestrationRunId,
      applicationId: offer.applicationId,
      offerId: offer.id,
      candidateId: offer.application.candidate.id,
    }).catch(() => {});
  }

  res.json({ offer: updated });
}

export async function negotiateOffer(req: AuthRequest, res: Response): Promise<void> {
  const { notes } = req.body;
  if (!notes?.trim()) {
    res.status(400).json({ error: 'Revision request notes are required.' });
    return;
  }

  const offer = await prisma.offer.findUnique({
    where: { id: req.params.id },
    include: { application: { include: { candidate: { select: { email: true } } } } },
  });

  if (!offer) {
    res.status(404).json({ error: 'Offer not found.' });
    return;
  }
  if (offer.application.candidate.email !== req.user!.email) {
    res.status(403).json({ error: 'Forbidden.' });
    return;
  }
  if (offer.status === 'ACCEPTED') {
    res.status(400).json({ error: 'Cannot request revisions on an accepted offer.' });
    return;
  }

  const updated = await prisma.offer.update({
    where: { id: offer.id },
    data: { status: 'REVISION_REQUESTED', negotiationNotes: notes.trim() },
  });

  // Emit event so OfferAgent can run negotiation strategy
  const agentTask = await prisma.agentTask.findFirst({
    where: { applicationId: offer.applicationId, agentType: 'OFFER', orchestrationRunId: { not: null } },
    select: { orchestrationRunId: true },
  });
  if (agentTask?.orchestrationRunId) {
    await publishEvent('OFFER_REVISION_REQUESTED', {
      orchestrationRunId: agentTask.orchestrationRunId,
      applicationId: offer.applicationId,
      offerId: offer.id,
      notes: notes.trim(),
    }).catch(() => {});
  }

  res.json({ offer: updated });
}
