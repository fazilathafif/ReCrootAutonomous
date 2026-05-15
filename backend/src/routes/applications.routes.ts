import { Router } from 'express';
import { listApplications, getApplication, createApplication, updateStage, updateStatus, withdrawApplication, overruleApplication, reassignAssessment, statusInsight, checkAuthenticity, predictSuccess } from '../controllers/applications.controller';
import { authenticate } from '../middleware/auth.middleware';
import { authorize } from '../middleware/rbac.middleware';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();
const reviewers = ['RECRUITER', 'HR_ADMIN', 'HIRING_MANAGER'];

router.get('/', authenticate, asyncHandler(listApplications));
router.get('/:id/status-insight', authenticate, authorize('CANDIDATE'), asyncHandler(statusInsight));
router.get('/:id', authenticate, asyncHandler(getApplication));
router.post('/', authenticate, authorize('CANDIDATE', 'RECRUITER'), asyncHandler(createApplication));
router.patch('/:id/withdraw', authenticate, authorize('CANDIDATE'), asyncHandler(withdrawApplication));
router.patch('/:id/stage', authenticate, authorize('RECRUITER', 'HIRING_MANAGER', 'HR_ADMIN'), asyncHandler(updateStage));
router.patch('/:id/status', authenticate, authorize('RECRUITER', 'HIRING_MANAGER', 'HR_ADMIN'), asyncHandler(updateStatus));
router.patch('/:id/overrule', authenticate, authorize('HR_ADMIN'), asyncHandler(overruleApplication));
router.post('/:id/reassign-assessment', authenticate, authorize('HR_ADMIN'), asyncHandler(reassignAssessment));
router.post('/:id/authenticity', authenticate, authorize(...reviewers), asyncHandler(checkAuthenticity));
router.post('/:id/success-prediction', authenticate, authorize(...reviewers), asyncHandler(predictSuccess));

export default router;
