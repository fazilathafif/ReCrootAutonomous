import { Router } from 'express';
import { Request, Response } from 'express';
import { prisma } from '../app';
import { authenticate } from '../middleware/auth.middleware';
import { authorize } from '../middleware/rbac.middleware';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();

async function listRequisitions(_req: Request, res: Response): Promise<void> {
  const requisitions = await prisma.requisition.findMany({
    include: {
      department: { select: { name: true } },
      createdBy: { select: { firstName: true, lastName: true } },
      jobs: { select: { id: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
  res.json({ requisitions });
}

router.get('/', authenticate, authorize('HR_ADMIN', 'RECRUITER', 'HIRING_MANAGER', 'EXECUTIVE'), asyncHandler(listRequisitions));

export default router;
