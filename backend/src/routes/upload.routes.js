import { Router } from 'express';
import { authenticate, authorize } from '../middlewares/auth.js';
import { upload } from '../middlewares/upload.js';
import { ApiError } from '../utils/ApiError.js';
import { uploadImages, deleteImage } from '../controllers/upload.controller.js';

const router = Router();
router.use(authenticate, authorize('ADMIN'));

// Map multer errors (size/limit) to clean 400s instead of generic 500s.
const handleUpload = (mw) => (req, res, next) =>
  mw(req, res, (err) => {
    if (!err) return next();
    if (err.code === 'LIMIT_FILE_SIZE') return next(new ApiError(400, 'Each image must be 5MB or smaller'));
    if (err.code === 'LIMIT_UNEXPECTED_FILE') return next(new ApiError(400, 'Too many images (max 6 per upload)'));
    return next(new ApiError(400, err.message || 'Upload failed'));
  });

router.post('/images', handleUpload(upload.array('images', 6)), uploadImages);
router.delete('/images', deleteImage);

export default router;
