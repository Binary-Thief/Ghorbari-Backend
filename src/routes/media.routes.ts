import { Router } from 'express';
import mongoose from 'mongoose';
import { Media } from '../models/Media.model';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';

const router = Router();

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    if (!mongoose.isValidObjectId(id)) {
      throw new ApiError(400, 'Invalid media ID', 'INVALID_ID');
    }

    const media = await Media.findById(id);
    if (!media) {
      throw new ApiError(404, 'Image not found', 'NOT_FOUND');
    }

    res.setHeader('Content-Type', media.contentType);
    res.setHeader('Content-Length', String(media.size));
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    return res.status(200).send(media.data);
  }),
);

export default router;
