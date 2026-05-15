import { Router } from 'express';
import { getSalaryInsight, getMarketIntelligence } from '../controllers/insights.controller';
import { authenticate } from '../middleware/auth.middleware';
import { authorize } from '../middleware/rbac.middleware';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();
const staff = ['RECRUITER', 'HR_ADMIN', 'HIRING_MANAGER'];

router.get('/salary', authenticate, asyncHandler(getSalaryInsight));
router.get('/market', authenticate, authorize(...staff), asyncHandler(getMarketIntelligence));

export default router;
