import { Router } from 'express';
import { listTemplates, createTemplate, getTemplate, updateTemplate, addQuestion, deleteQuestion, myCandidateAssessments, startAssessment, submitAssessment } from '../controllers/assessments.controller';
import { authenticate } from '../middleware/auth.middleware';
import { authorize } from '../middleware/rbac.middleware';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();
const mgmt = ['RECRUITER', 'HR_ADMIN'];

router.get('/', authenticate, authorize(...mgmt), asyncHandler(listTemplates));
router.post('/', authenticate, authorize(...mgmt), asyncHandler(createTemplate));
router.get('/mine', authenticate, authorize('CANDIDATE'), asyncHandler(myCandidateAssessments));
router.get('/:id', authenticate, asyncHandler(getTemplate));
router.patch('/:id', authenticate, authorize(...mgmt), asyncHandler(updateTemplate));
router.post('/:id/questions', authenticate, authorize(...mgmt), asyncHandler(addQuestion));
router.delete('/:id/questions/:qId', authenticate, authorize(...mgmt), asyncHandler(deleteQuestion));
router.post('/:id/start', authenticate, authorize('CANDIDATE'), asyncHandler(startAssessment));
router.post('/:id/submit', authenticate, authorize('CANDIDATE'), asyncHandler(submitAssessment));

export default router;
