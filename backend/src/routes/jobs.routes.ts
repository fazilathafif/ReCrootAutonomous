import { Router } from 'express';
import { listJobs, getJob, createJob, updateJob, deleteJob } from '../controllers/jobs.controller';
import { authenticate } from '../middleware/auth.middleware';
import { authorize } from '../middleware/rbac.middleware';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();

router.get('/', authenticate, asyncHandler(listJobs));
router.get('/:id', authenticate, asyncHandler(getJob));
router.post('/', authenticate, authorize('RECRUITER', 'HR_ADMIN'), asyncHandler(createJob));
router.patch('/:id', authenticate, authorize('RECRUITER', 'HR_ADMIN'), asyncHandler(updateJob));
router.delete('/:id', authenticate, authorize('HR_ADMIN'), asyncHandler(deleteJob));

export default router;
