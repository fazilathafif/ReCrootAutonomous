import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { authorize } from '../middleware/rbac.middleware';
import { asyncHandler } from '../middleware/asyncHandler';
import {
  listEngagements, createEngagement,
  getOnboarding, upsertOnboarding, listHiredOnboarding,
} from '../controllers/workforce.controller';

const router = Router();
const staff = ['RECRUITER', 'HR_ADMIN'];
const admin = ['HR_ADMIN'];

router.get('/candidates/:id/engagements', authenticate, authorize(...staff), asyncHandler(listEngagements));
router.post('/candidates/:id/engagements', authenticate, authorize(...staff), asyncHandler(createEngagement));

router.get('/onboarding', authenticate, authorize(...admin), asyncHandler(listHiredOnboarding));
router.get('/applications/:id/onboarding', authenticate, authorize(...admin), asyncHandler(getOnboarding));
router.post('/applications/:id/onboarding', authenticate, authorize(...admin), asyncHandler(upsertOnboarding));
router.patch('/applications/:id/onboarding', authenticate, authorize(...admin), asyncHandler(upsertOnboarding));

export default router;
