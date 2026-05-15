import { Router } from 'express';
import { chatWithCoach, getCoachingHistory } from '../controllers/coaching.controller';
import { authenticate } from '../middleware/auth.middleware';
import { authorize } from '../middleware/rbac.middleware';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();

router.post('/chat', authenticate, authorize('CANDIDATE'), asyncHandler(chatWithCoach));
router.get('/history', authenticate, authorize('CANDIDATE'), asyncHandler(getCoachingHistory));

export default router;
