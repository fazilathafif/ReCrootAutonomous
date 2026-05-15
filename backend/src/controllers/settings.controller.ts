import { Request, Response } from 'express';
import fs from 'fs/promises';
import path from 'path';
import { randomBytes } from 'crypto';
import { Prisma } from '@prisma/client';
import { prisma } from '../app';
import { AuthRequest } from '../middleware/auth.middleware';

const UPLOADS_DIR = path.join(process.cwd(), 'uploads', 'offer-templates');

const DEFAULT_SETTINGS: Record<string, Prisma.InputJsonValue> = {
  REJECTION_EMAIL_CONFIG: { afterInterview: true, afterHiringDecision: true, afterScreening: true },
  INTERVIEW_STAGES_CONFIG: {
    stages: [
      { order: 1, name: 'Technical Interview', type: 'TECHNICAL',  duration: 60 },
      { order: 2, name: 'HR Interview',         type: 'BEHAVIORAL', duration: 45 },
    ],
  },
};

export async function getSettings(_req: Request, res: Response): Promise<void> {
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await prisma.systemSettings.upsert({
      where: { key },
      update: {},
      create: { key, value },
    });
  }
  const settings = await prisma.systemSettings.findMany();
  const out: Record<string, unknown> = {};
  for (const s of settings) out[s.key] = s.value;
  res.json({ settings: out });
}

export async function updateSettings(req: AuthRequest, res: Response): Promise<void> {
  const { key, value } = req.body as { key: string; value: Prisma.InputJsonValue };
  if (!key) { res.status(400).json({ error: 'key is required' }); return; }
  const record = await prisma.systemSettings.upsert({
    where: { key },
    update: { value },
    create: { key, value },
  });
  res.json({ setting: record });
}

export async function getOfferTemplate(_req: Request, res: Response): Promise<void> {
  const template = await prisma.offerLetterTemplate.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: 'desc' },
    select: { id: true, fileName: true, createdAt: true },
  });
  res.json({ template: template ?? null });
}

export async function uploadOfferTemplate(req: AuthRequest, res: Response): Promise<void> {
  if (!req.file) { res.status(400).json({ error: 'No file uploaded' }); return; }

  const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (req.file.mimetype !== DOCX_MIME && !req.file.originalname.endsWith('.docx')) {
    res.status(422).json({ error: 'Only .docx files are accepted' });
    return;
  }

  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const storedName = `${randomBytes(16).toString('hex')}.docx`;
  const storedPath = path.join(UPLOADS_DIR, storedName);
  await fs.writeFile(storedPath, req.file.buffer);

  await prisma.offerLetterTemplate.updateMany({ data: { isActive: false } });

  const template = await prisma.offerLetterTemplate.create({
    data: {
      fileName:     req.file.originalname,
      storedPath,
      isActive:     true,
      uploadedById: req.user!.sub,
    },
    select: { id: true, fileName: true, createdAt: true },
  });

  res.status(201).json({ template });
}

export async function deleteOfferTemplate(_req: Request, res: Response): Promise<void> {
  const template = await prisma.offerLetterTemplate.findFirst({
    where: { isActive: true },
    orderBy: { createdAt: 'desc' },
  });
  if (!template) { res.status(404).json({ error: 'No active template' }); return; }

  await prisma.offerLetterTemplate.update({ where: { id: template.id }, data: { isActive: false } });
  await fs.unlink(template.storedPath).catch(() => {});

  res.json({ message: 'Template removed. Default template will be used.' });
}
