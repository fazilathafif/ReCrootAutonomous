import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { authorize } from '../middleware/rbac.middleware';
import { asyncHandler } from '../middleware/asyncHandler';
import { generateReport, getReport } from '../controllers/reports.controller';

const router = Router();

// Candidate (own apps), Recruiter, HR_ADMIN can generate or view
router.post(
  '/applications/:id/report',
  authenticate,
  authorize('CANDIDATE', 'RECRUITER', 'HR_ADMIN', 'HIRING_MANAGER'),
  asyncHandler(generateReport)
);

router.get(
  '/applications/:id/report',
  authenticate,
  authorize('CANDIDATE', 'RECRUITER', 'HR_ADMIN', 'HIRING_MANAGER'),
  asyncHandler(getReport)
);

export default router;
