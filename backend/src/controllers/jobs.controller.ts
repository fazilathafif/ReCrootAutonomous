import { Request, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../app';

const CreateJobSchema = z.object({
  requisitionId: z.string().optional(),
  title: z.string().min(1),
  slug: z.string().optional(),
  department: z.string().optional(),
  location: z.string().optional(),
  type: z.string().optional(),
  description: z.string().optional(),
  salaryMin: z.number().optional(),
  salaryMax: z.number().optional(),
});

export async function listJobs(req: Request, res: Response): Promise<void> {
  const { status, search, limit = '20', offset = '0' } = req.query;
  const jobs = await prisma.job.findMany({
    where: {
      ...(status ? { status: status as any } : {}),
      ...(search ? { title: { contains: search as string, mode: 'insensitive' } } : {}),
    },
    include: { requisition: { include: { department: true } }, _count: { select: { applications: true } } },
    take: parseInt(limit as string),
    skip: parseInt(offset as string),
    orderBy: { createdAt: 'desc' },
  });
  const total = await prisma.job.count({ where: status ? { status: status as any } : {} });
  res.json({ jobs, total });
}

export async function getJob(req: Request, res: Response): Promise<void> {
  const job = await prisma.job.findUnique({
    where: { id: req.params.id },
    include: { requisition: { include: { department: true } }, applications: { include: { candidate: true } } },
  });
  if (!job) {
    res.status(404).json({ error: 'Job not found' });
    return;
  }
  res.json({ job });
}

export async function createJob(req: Request, res: Response): Promise<void> {
  const parsed = CreateJobSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.flatten() });
    return;
  }
  const { slug: slugInput, title, requisitionId } = parsed.data;
  const slug = slugInput ?? title.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '') + '-' + Date.now();
  const job = await prisma.job.create({
    data: {
      title,
      slug,
      ...(requisitionId ? { requisitionId } : {}),
    },
  });
  res.status(201).json({ job });
}

export async function updateJob(req: Request, res: Response): Promise<void> {
  const job = await prisma.job.update({
    where: { id: req.params.id },
    data: req.body,
  });
  res.json({ job });
}

export async function deleteJob(req: Request, res: Response): Promise<void> {
  await prisma.job.delete({ where: { id: req.params.id } });
  res.status(204).send();
}
