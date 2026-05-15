import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { authorize } from '../middleware/rbac.middleware';
import { asyncHandler } from '../middleware/asyncHandler';
import { getSkillIntelligence, getCandidateSkillFit } from '../controllers/skills.controller';

const router = Router();
const all = ['RECRUITER', 'HR_ADMIN', 'HIRING_MANAGER', 'EXECUTIVE', 'CANDIDATE', 'INTERVIEWER'];
const staff = ['RECRUITER', 'HR_ADMIN', 'HIRING_MANAGER'];

router.get('/intelligence', authenticate, authorize(...all), asyncHandler(getSkillIntelligence));
router.get('/candidates/:id/fit', authenticate, authorize(...staff), asyncHandler(getCandidateSkillFit));

export default router;
