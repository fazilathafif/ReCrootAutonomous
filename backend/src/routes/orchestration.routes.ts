import { Router } from 'express';
import { authenticate } from '../middleware/auth.middleware';
import { authorize } from '../middleware/rbac.middleware';
import { asyncHandler } from '../middleware/asyncHandler';
import {
  startRun,
  listRuns,
  getRun,
  actionGate,
  pauseRun,
  resumeRun,
  getActivity,
  overrideRun,
  listGates,
  advanceApplicationStage,
  sourceMore,
  recoverInterviews,
  regenerateOfferLetter,
  updateOfferLetter,
} from '../controllers/orchestration.controller';

const router = Router();
const all = ['RECRUITER', 'HR_ADMIN', 'HIRING_MANAGER'];
const admins = ['HR_ADMIN'];
const actors = ['HR_ADMIN', 'HIRING_MANAGER'];

router.post('/runs',                              authenticate, authorize('RECRUITER', 'HR_ADMIN'), asyncHandler(startRun));
router.get('/runs',                               authenticate, authorize(...all),                  asyncHandler(listRuns));
router.get('/runs/:runId',                        authenticate, authorize(...all),                  asyncHandler(getRun));
router.post('/runs/:runId/gates/:gateId/action',  authenticate, authorize(...actors),               asyncHandler(actionGate));
router.post('/runs/:runId/pause',                 authenticate, authorize(...admins),               asyncHandler(pauseRun));
router.post('/runs/:runId/resume',                authenticate, authorize(...admins),               asyncHandler(resumeRun));
router.get('/runs/:runId/activity',               authenticate, authorize(...all),                  asyncHandler(getActivity));
router.post('/runs/:runId/override',              authenticate, authorize(...admins),               asyncHandler(overrideRun));
router.get('/runs/:runId/gates',                  authenticate, authorize(...all),    asyncHandler(listGates));
router.post('/runs/:runId/applications/:applicationId/advance-stage',
                                                  authenticate, authorize(...admins), asyncHandler(advanceApplicationStage));
router.post('/runs/:runId/source-more',           authenticate, authorize(...admins), asyncHandler(sourceMore));
router.post('/runs/:runId/recover-interviews',    authenticate, authorize(...admins), asyncHandler(recoverInterviews));
router.post('/runs/:runId/gates/:gateId/regenerate-letter', authenticate, authorize(...admins), asyncHandler(regenerateOfferLetter));
router.patch('/runs/:runId/gates/:gateId/offer-letter',     authenticate, authorize(...admins), asyncHandler(updateOfferLetter));

export default router;
