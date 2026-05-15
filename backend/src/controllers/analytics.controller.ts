import { Request, Response } from 'express';
import { prisma } from '../app';

export async function getOverview(_req: Request, res: Response): Promise<void> {
  const [openJobs, activeCandidates, interviewsThisWeek, pendingOffers, hiredThisMonth] =
    await Promise.all([
      prisma.job.count({ where: { status: 'PUBLISHED' } }),
      prisma.application.count({ where: { status: { in: ['SCREENING', 'SHORTLISTED', 'INTERVIEWING'] } } }),
      prisma.interview.count({
        where: {
          scheduledAt: {
            gte: new Date(new Date().setDate(new Date().getDate() - new Date().getDay())),
          },
          status: { in: ['SCHEDULED', 'COMPLETED'] },
        },
      }),
      prisma.offer.count({ where: { status: { in: ['DRAFT', 'PENDING_APPROVAL', 'SENT'] } } }),
      prisma.application.count({
        where: {
          status: 'HIRED',
          updatedAt: { gte: new Date(new Date().getFullYear(), new Date().getMonth(), 1) },
        },
      }),
    ]);

  res.json({ openJobs, activeCandidates, interviewsThisWeek, pendingOffers, hiredThisMonth });
}

export async function getPipeline(_req: Request, res: Response): Promise<void> {
  const stages = ['APPLIED', 'PHONE_SCREEN', 'TECHNICAL_SCREEN', 'FIRST_ROUND', 'SECOND_ROUND', 'FINAL_ROUND', 'OFFER', 'HIRED'];
  const counts = await Promise.all(
    stages.map((stage) => prisma.application.count({ where: { stage: stage as any } }))
  );
  res.json({ pipeline: stages.map((stage, i) => ({ stage, count: counts[i] })) });
}

export async function getTimeToHire(_req: Request, res: Response): Promise<void> {
  const hired = await prisma.application.findMany({
    where: { status: 'HIRED' },
    select: { createdAt: true, updatedAt: true },
    take: 100,
    orderBy: { updatedAt: 'desc' },
  });
  const avg =
    hired.reduce((acc, a) => acc + (a.updatedAt.getTime() - a.createdAt.getTime()), 0) /
    (hired.length || 1);
  res.json({ averageDaysToHire: Math.round(avg / (1000 * 60 * 60 * 24)) });
}

export async function getSourceEffectiveness(_req: Request, res: Response): Promise<void> {
  const sources = ['DIRECT', 'LINKEDIN', 'REFERRAL', 'JOB_BOARD', 'SOURCED', 'AGENCY'];
  const data = await Promise.all(
    sources.map(async (source) => {
      const total = await prisma.candidate.count({ where: { source: source as any } });
      const hired = await prisma.candidate.count({
        where: { source: source as any, applications: { some: { status: 'HIRED' } } },
      });
      return { source, total, hired, conversionRate: total > 0 ? Math.round((hired / total) * 100) : 0 };
    })
  );
  res.json({ sources: data });
}

export async function getMonthlyHires(_req: Request, res: Response): Promise<void> {
  const months = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date();
    d.setDate(1);
    d.setMonth(d.getMonth() - i);
    const start = new Date(d.getFullYear(), d.getMonth(), 1);
    const end = new Date(d.getFullYear(), d.getMonth() + 1, 1);
    const hires = await prisma.application.count({
      where: { status: 'HIRED', updatedAt: { gte: start, lt: end } },
    });
    months.push({ month: start.toLocaleDateString('en-US', { month: 'short' }), hires });
  }
  res.json({ months });
}

export async function getDepartmentBreakdown(_req: Request, res: Response): Promise<void> {
  const applications = await prisma.application.findMany({
    select: {
      stage: true,
      job: { select: { requisition: { select: { department: { select: { name: true } } } } } },
    },
  });
  const deptMap: Record<string, { applied: number; screening: number; interviewing: number; offered: number; hired: number }> = {};
  for (const app of applications) {
    const dept = app.job?.requisition?.department?.name ?? 'Other';
    if (!deptMap[dept]) deptMap[dept] = { applied: 0, screening: 0, interviewing: 0, offered: 0, hired: 0 };
    const s = app.stage;
    if (s === 'APPLIED') deptMap[dept].applied++;
    else if (s === 'PHONE_SCREEN' || s === 'TECHNICAL_SCREEN') deptMap[dept].screening++;
    else if (s === 'FIRST_ROUND' || s === 'SECOND_ROUND' || s === 'FINAL_ROUND') deptMap[dept].interviewing++;
    else if (s === 'OFFER') deptMap[dept].offered++;
    else if (s === 'HIRED') deptMap[dept].hired++;
  }
  const departments = Object.entries(deptMap).map(([dept, counts]) => ({ dept, ...counts }));
  res.json({ departments });
}
