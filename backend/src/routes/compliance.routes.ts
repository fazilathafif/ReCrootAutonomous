import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { authorize } from '../middleware/rbac.middleware';
import { asyncHandler } from '../middleware/asyncHandler';
import { getAuditLog, getAiDecisions, getBiasReport, exportAuditLog } from '../controllers/compliance.controller';

const router = Router();
const admins = ['HR_ADMIN', 'EXECUTIVE'];
const reviewers = ['HR_ADMIN', 'EXECUTIVE', 'RECRUITER'];

router.get('/audit-log', authenticate, authorize(...admins), asyncHandler(getAuditLog));
router.get('/ai-decisions', authenticate, authorize(...reviewers), asyncHandler(getAiDecisions));
router.get('/bias-report', authenticate, authorize(...admins), asyncHandler(getBiasReport));
router.get('/audit-log/export', authenticate, authorize('HR_ADMIN'), asyncHandler(exportAuditLog));

export default router;
