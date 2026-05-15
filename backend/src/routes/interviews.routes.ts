import { Router } from 'express';
import { listInterviews, getInterview, createInterview, updateInterview, submitFeedback, requestReschedule, generateAiFeedback, overrideInterview, declineInterview, interviewerRescheduleRequest } from '../controllers/interviews.controller';
import { authenticate } from '../middleware/auth.middleware';
import { authorize } from '../middleware/rbac.middleware';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();

router.get('/', authenticate, asyncHandler(listInterviews));
router.post('/', authenticate, authorize('RECRUITER', 'HR_ADMIN'), asyncHandler(createInterview));
router.get('/:id', authenticate, authorize('INTERVIEWER', 'RECRUITER', 'HR_ADMIN', 'HIRING_MANAGER'), asyncHandler(getInterview));
router.patch('/:id', authenticate, authorize('RECRUITER', 'HR_ADMIN', 'INTERVIEWER'), asyncHandler(updateInterview));
router.post('/:id/feedback', authenticate, authorize('INTERVIEWER', 'HIRING_MANAGER', 'RECRUITER'), asyncHandler(submitFeedback));
router.post('/:id/reschedule-request', authenticate, authorize('CANDIDATE'), asyncHandler(requestReschedule));
router.post('/:id/interviewer-reschedule-request', authenticate, authorize('INTERVIEWER'), asyncHandler(interviewerRescheduleRequest));
router.post('/:id/decline', authenticate, authorize('INTERVIEWER'), asyncHandler(declineInterview));
router.post('/:id/ai-feedback', authenticate, authorize('RECRUITER', 'HR_ADMIN', 'HIRING_MANAGER'), asyncHandler(generateAiFeedback));
router.post('/:id/override',   authenticate, authorize('HR_ADMIN'),                                asyncHandler(overrideInterview));

export default router;
