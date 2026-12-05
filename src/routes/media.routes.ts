import { Router } from 'express';
import mongoose from 'mongoose';
import { authenticate } from '../middlewares/authenticate';
import { propertyImageUpload } from '../middlewares/upload';
import { Media } from '../models/Media.model';
import { deleteCloudinaryAsset, uploadImagesWithMeta } from '../services/upload.service';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';

const router = Router();

router.post(
  '/upload',
  authenticate,
  propertyImageUpload.array('images', 8),
  asyncHandler(async (req, res) => {
    const files = Array.isArray(req.files) ? (req.files as Express.Multer.File[]) : [];
    if (files.length === 0) {
      throw new ApiError(400, 'Please attach at least one image file (field: images)', 'NO_FILES');
    }

    const folder = req.body?.folder === 'profiles' ? 'profiles' : 'properties';
    const items = await uploadImagesWithMeta(files, folder, req.user!.id);

    return sendSuccess(
      res,
      {
        ids: items.map((item) => item.id),
        urls: items.map((item) => item.url),
        items,
        count: items.length,
      },
      'Images uploaded successfully',
      201,
    );
  }),
);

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

    if (media.storage === 'cloudinary' && media.url) {
      return res.redirect(302, media.url);
    }

    if (!media.data) {
      throw new ApiError(404, 'Image data not found', 'NOT_FOUND');
    }

    res.setHeader('Content-Type', media.contentType);
    res.setHeader('Content-Length', String(media.size));
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    return res.status(200).send(media.data);
  }),
);

router.delete(
  '/:id',
  authenticate,
  asyncHandler(async (req, res) => {
    const id = String(req.params.id);
    if (!mongoose.isValidObjectId(id)) {
      throw new ApiError(400, 'Invalid media ID', 'INVALID_ID');
    }

    const media = await Media.findById(id);
    if (!media) {
      throw new ApiError(404, 'Image not found', 'NOT_FOUND');
    }

    if (media.ownerId && String(media.ownerId) !== req.user!.id) {
      throw new ApiError(403, 'You can only delete images you uploaded', 'FORBIDDEN');
    }

    if (media.storage === 'cloudinary' && media.publicId) {
      await deleteCloudinaryAsset(media.publicId);
    }

    await Media.deleteOne({ _id: media._id });
    return sendSuccess(res, null, 'Image deleted successfully');
  }),
);

export default router;
