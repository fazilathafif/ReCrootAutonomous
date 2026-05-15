import { Router } from 'express';
import { listOffers, createOffer, updateOffer, sendOffer, acceptOffer, negotiateOffer } from '../controllers/offers.controller';
import { authenticate } from '../middleware/auth.middleware';
import { authorize } from '../middleware/rbac.middleware';
import { asyncHandler } from '../middleware/asyncHandler';

const router = Router();

router.get('/', authenticate, authorize('RECRUITER', 'HR_ADMIN', 'EXECUTIVE'), asyncHandler(listOffers));
router.post('/', authenticate, authorize('RECRUITER', 'HR_ADMIN'), asyncHandler(createOffer));
router.patch('/:id/accept', authenticate, authorize('CANDIDATE'), asyncHandler(acceptOffer));
router.patch('/:id/negotiate', authenticate, authorize('CANDIDATE'), asyncHandler(negotiateOffer));
router.patch('/:id', authenticate, authorize('RECRUITER', 'HR_ADMIN'), asyncHandler(updateOffer));
router.post('/:id/send', authenticate, authorize('RECRUITER', 'HR_ADMIN'), asyncHandler(sendOffer));

export default router;
