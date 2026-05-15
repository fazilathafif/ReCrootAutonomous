import { Router } from 'express';
import multer from 'multer';
import {
  listCandidates, getCandidate, createCandidate, updateCandidate,
  getMyProfile, updateMyProfile, uploadResume, getRecommendations, enhanceResume, getLearningPath,
} from '../controllers/candidates.controller';
import { authenticate } from '../middleware/auth.middleware';
import { authorize } from '../middleware/rbac.middleware';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

// Candidate self-service routes (must come before /:id to avoid matching 'me' as an ID)
router.get('/me', authenticate, authorize('CANDIDATE'), asyncHandler(getMyProfile));
router.patch('/me', authenticate, authorize('CANDIDATE'), asyncHandler(updateMyProfile));
router.post('/upload-resume', authenticate, authorize('CANDIDATE'), upload.single('resume'), asyncHandler(uploadResume));
router.get('/recommendations', authenticate, authorize('CANDIDATE'), asyncHandler(getRecommendations));
router.post('/enhance-resume', authenticate, authorize('CANDIDATE'), asyncHandler(enhanceResume));
router.get('/learning-path', authenticate, authorize('CANDIDATE'), asyncHandler(getLearningPath));

// Recruiter / admin routes
router.get('/', authenticate, authorize('RECRUITER', 'HIRING_MANAGER', 'HR_ADMIN', 'EXECUTIVE'), asyncHandler(listCandidates));
router.get('/:id', authenticate, authorize('RECRUITER', 'HIRING_MANAGER', 'HR_ADMIN'), asyncHandler(getCandidate));
router.post('/', authenticate, authorize('RECRUITER', 'HR_ADMIN'), asyncHandler(createCandidate));
router.patch('/:id', authenticate, authorize('RECRUITER', 'HR_ADMIN'), asyncHandler(updateCandidate));

export default router;
