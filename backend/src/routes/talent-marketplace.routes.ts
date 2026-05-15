import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { authorize } from '../middleware/rbac.middleware';
import { asyncHandler } from '../middleware/asyncHandler';
import { listInternalMatches, getUserMobilityReport, updateUserMobilityProfile } from '../controllers/talent-marketplace.controller';

const router = Router();
const managers = ['HR_ADMIN', 'HIRING_MANAGER', 'EXECUTIVE'];

router.get('/', authenticate, authorize(...managers), asyncHandler(listInternalMatches));
router.get('/users/:id', authenticate, authorize('HR_ADMIN', 'HIRING_MANAGER'), asyncHandler(getUserMobilityReport));
router.patch('/users/:id', authenticate, authorize('HR_ADMIN'), asyncHandler(updateUserMobilityProfile));

export default router;
