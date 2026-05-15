import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { authorize } from '../middleware/rbac.middleware';
import { asyncHandler } from '../middleware/asyncHandler';
import { prisma } from '../app';
import { Response } from 'express';
import { AuthRequest } from '../middleware/auth.middleware';

const router = Router();

async function getUsage(req: AuthRequest, res: Response): Promise<void> {
  const { from, to, type } = req.query;
  const events = await prisma.usageEvent.findMany({
    where: {
      ...(type ? { type: type as string } : {}),
      ...(from || to ? {
        timestamp: {
          ...(from ? { gte: new Date(from as string) } : {}),
          ...(to ? { lte: new Date(to as string) } : {}),
        },
      } : {}),
    },
    orderBy: { timestamp: 'desc' },
    take: 500,
  });

  // group by type
  const summary: Record<string, number> = {};
  for (const e of events) {
    summary[e.type] = (summary[e.type] ?? 0) + 1;
  }

  res.json({ events: events.slice(0, 100), summary, total: events.length });
}

router.get('/usage', authenticate, authorize('HR_ADMIN', 'EXECUTIVE'), asyncHandler(getUsage));

export default router;
