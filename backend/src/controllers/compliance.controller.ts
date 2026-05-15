import { Response } from 'express';
import { prisma } from '../app';
import { AuthRequest } from '../middleware/auth.middleware';

export async function getAuditLog(req: AuthRequest, res: Response): Promise<void> {
  const { entityType, entityId, action, from, to, limit = '50', offset = '0' } = req.query;

  const logs = await prisma.auditLog.findMany({
    where: {
      ...(entityType ? { entityType: entityType as string } : {}),
      ...(entityId ? { entityId: entityId as string } : {}),
      ...(action ? { action: action as any } : {}),
      ...(from || to ? {
        timestamp: {
          ...(from ? { gte: new Date(from as string) } : {}),
          ...(to ? { lte: new Date(to as string) } : {}),
        },
      } : {}),
    },
    orderBy: { timestamp: 'desc' },
    take: parseInt(limit as string),
    skip: parseInt(offset as string),
  });

  res.json({ logs, total: logs.length });
}

export async function getAiDecisions(req: AuthRequest, res: Response): Promise<void> {
  const aiActions = ['AI_SCORE_GENERATED', 'AUTHENTICITY_CHECKED', 'SUCCESS_PREDICTED', 'SKILLS_ANALYSED', 'MARKET_INTEL_GENERATED'];
  const decisions = await prisma.auditLog.findMany({
    where: { action: { in: aiActions as any[] } },
    orderBy: { timestamp: 'desc' },
    take: 100,
  });
  res.json({ decisions });
}

export async function getBiasReport(_req: AuthRequest, res: Response): Promise<void> {
  // Score distributions by candidate source channel
  const applications = await prisma.application.findMany({
    select: {
      aiScore: true,
      status: true,
      stage: true,
      candidate: { select: { source: true } },
    },
    where: { aiScore: { not: null } },
  });

  const bySource: Record<string, { count: number; totalScore: number; hired: number; rejected: number }> = {};
  for (const app of applications) {
    const src = app.candidate.source;
    if (!bySource[src]) bySource[src] = { count: 0, totalScore: 0, hired: 0, rejected: 0 };
    bySource[src].count++;
    bySource[src].totalScore += app.aiScore ?? 0;
    if (app.status === 'HIRED') bySource[src].hired++;
    if (app.status === 'REJECTED') bySource[src].rejected++;
  }

  const distribution = Object.entries(bySource).map(([source, d]) => ({
    source,
    count: d.count,
    avgScore: d.count > 0 ? Math.round(d.totalScore / d.count) : 0,
    conversionRate: d.count > 0 ? Math.round((d.hired / d.count) * 100) : 0,
    rejectionRate: d.count > 0 ? Math.round((d.rejected / d.count) * 100) : 0,
  }));

  res.json({ distribution });
}

export async function exportAuditLog(req: AuthRequest, res: Response): Promise<void> {
  const logs = await prisma.auditLog.findMany({
    orderBy: { timestamp: 'desc' },
    take: 5000,
  });

  const header = 'id,action,entityType,entityId,performedByRole,aiModel,timestamp\n';
  const rows = logs
    .map((l) =>
      [l.id, l.action, l.entityType, l.entityId, l.performedByRole ?? '', l.aiModel ?? '', l.timestamp.toISOString()].join(',')
    )
    .join('\n');

  res.setHeader('Content-Type', 'text/csv');
  res.setHeader('Content-Disposition', 'attachment; filename="audit-log.csv"');
  res.send(header + rows);
}
