import { Router } from 'express';
import multer from 'multer';
import { authenticate } from '../middleware/auth.middleware';
import { authorize } from '../middleware/rbac.middleware';
import { asyncHandler } from '../middleware/asyncHandler';
import {
  getSettings,
  updateSettings,
  getOfferTemplate,
  uploadOfferTemplate,
  deleteOfferTemplate,
} from '../controllers/settings.controller';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ok = file.mimetype === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
      || file.originalname.endsWith('.docx');
    cb(null, ok);
  },
});

const router = Router();

router.get('/',                 authenticate, authorize('HR_ADMIN'), asyncHandler(getSettings));
router.put('/',                 authenticate, authorize('HR_ADMIN'), asyncHandler(updateSettings));
router.get('/offer-template',   authenticate, authorize('HR_ADMIN'), asyncHandler(getOfferTemplate));
router.post('/offer-template',  authenticate, authorize('HR_ADMIN'), upload.single('template'), asyncHandler(uploadOfferTemplate));
router.delete('/offer-template',authenticate, authorize('HR_ADMIN'), asyncHandler(deleteOfferTemplate));

export default router;
