import { Router } from 'express';
import { getOverview, getPipeline, getTimeToHire, getSourceEffectiveness, getMonthlyHires, getDepartmentBreakdown } from '../controllers/analytics.controller';
import { authenticate } from '../middleware/auth.middleware';
import { authorize } from '../middleware/rbac.middleware';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();
const execs = ['EXECUTIVE', 'HR_ADMIN', 'RECRUITER', 'HIRING_MANAGER'];

router.get('/overview', authenticate, authorize(...execs), asyncHandler(getOverview));
router.get('/pipeline', authenticate, authorize(...execs), asyncHandler(getPipeline));
router.get('/time-to-hire', authenticate, authorize(...execs), asyncHandler(getTimeToHire));
router.get('/source-effectiveness', authenticate, authorize(...execs), asyncHandler(getSourceEffectiveness));
router.get('/monthly-hires', authenticate, authorize(...execs), asyncHandler(getMonthlyHires));
router.get('/department-breakdown', authenticate, authorize(...execs), asyncHandler(getDepartmentBreakdown));

export default router;
