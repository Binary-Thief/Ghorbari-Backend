import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env';
import { Media } from '../models/Media.model';
import { ApiError } from '../utils/ApiError';
import { logger } from '../utils/logger';

if (env.hasCloudinary) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
  });
}

/**
 * Validates file magic bytes to ensure uploaded buffers are genuine JPEG, PNG, or WebP images.
 */
function detectImageMime(buffer: Buffer): string | null {
  if (buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg';
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png';
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return 'image/webp';
  }

  return null;
}

export interface UploadedMediaResult {
  id: string;
  url: string;
  contentType: string;
  size: number;
  storage: 'cloudinary' | 'mongodb';
}

function extractErrorDetails(err: unknown): { reason: string; httpCode?: number } {
  if (err instanceof Error) {
    const httpCode =
      'http_code' in err && typeof (err as { http_code?: unknown }).http_code === 'number'
        ? (err as { http_code: number }).http_code
        : undefined;
    return { reason: err.message || 'Unknown error', httpCode };
  }
  if (typeof err === 'object' && err !== null) {
    const record = err as Record<string, unknown>;
    const reason =
      typeof record.message === 'string' && record.message.trim().length > 0
        ? record.message
        : 'Unexpected upstream storage error';
    const httpCode = typeof record.http_code === 'number' ? record.http_code : undefined;
    return { reason, httpCode };
  }
  return { reason: String(err) };
}

export async function uploadImageWithMeta(
  file: Express.Multer.File,
  folder: 'properties' | 'profiles',
  ownerId?: string,
): Promise<UploadedMediaResult> {
  const contentType = detectImageMime(file.buffer);
  if (!contentType) {
    throw new ApiError(
      400,
      'Invalid or corrupted image file. Only JPEG, PNG, and WebP are supported.',
      'INVALID_IMAGE_SIGNATURE',
    );
  }

  if (env.hasCloudinary) {
    try {
      const cloudResult = await new Promise<{ publicId: string; secureUrl: string }>(
        (resolve, reject) => {
          const stream = cloudinary.uploader.upload_stream(
            {
              folder: `ghorbari/${folder}`,
              resource_type: 'image',
            },
            (error, result) => {
              if (error || !result?.secure_url) {
                reject(error ?? new Error('Cloudinary did not return a secure image URL'));
                return;
              }
              resolve({
                publicId: result.public_id,
                secureUrl: result.secure_url,
              });
            },
          );
          stream.end(file.buffer);
        },
      );

      // Save ONLY lightweight metadata + Cloudinary URL in MongoDB (no binary buffer)
      const savedMeta = await Media.create({
        ...(ownerId ? { ownerId } : {}),
        folder,
        storage: 'cloudinary',
        url: cloudResult.secureUrl,
        publicId: cloudResult.publicId,
        contentType,
        size: file.buffer.length,
      });

      return {
        id: String(savedMeta._id),
        url: cloudResult.secureUrl,
        contentType,
        size: file.buffer.length,
        storage: 'cloudinary',
      };
    } catch (err) {
      const { reason, httpCode } = extractErrorDetails(err);
      logger.warn(
        'Primary image upload to Cloudinary failed; switching to MongoDB media storage fallback.',
        {
          provider: 'cloudinary',
          folder,
          fileSizeBytes: file.buffer.length,
          ...(httpCode ? { httpCode } : {}),
          reason,
        },
      );
    }
  }

  // Persistent MongoDB storage fallback (works on Vercel serverless with zero external storage cost)
  try {
    const saved = await Media.create({
      ...(ownerId ? { ownerId } : {}),
      folder,
      storage: 'mongodb',
      contentType,
      size: file.buffer.length,
      data: file.buffer,
    });

    const id = String(saved._id);
    const url = `${env.APP_BASE_URL.replace(/\/$/, '')}/api/v1/media/${id}`;
    saved.url = url;
    await saved.save();

    return {
      id,
      url,
      contentType,
      size: file.buffer.length,
      storage: 'mongodb',
    };
  } catch (err) {
    const { reason } = extractErrorDetails(err);
    logger.error('Failed to persist uploaded image to MongoDB media storage.', {
      provider: 'mongodb',
      folder,
      fileSizeBytes: file.buffer.length,
      reason,
    });

    if (/quota|space/i.test(reason)) {
      throw new ApiError(
        507,
        'Media storage limit has been reached. Please try a smaller image or contact support.',
        'MEDIA_STORAGE_FULL',
      );
    }

    throw new ApiError(
      503,
      'Unable to save the uploaded image right now. Please try again in a moment.',
      'MEDIA_STORAGE_UNAVAILABLE',
    );
  }
}

export async function uploadImagesWithMeta(
  files: Express.Multer.File[],
  folder: 'properties' | 'profiles',
  ownerId?: string,
): Promise<UploadedMediaResult[]> {
  return Promise.all(files.map((file) => uploadImageWithMeta(file, folder, ownerId)));
}

export async function uploadImage(
  file: Express.Multer.File,
  folder: 'properties' | 'profiles',
  ownerId?: string,
): Promise<string> {
  const uploaded = await uploadImageWithMeta(file, folder, ownerId);
  return uploaded.url;
}

export async function uploadImages(
  files: Express.Multer.File[],
  folder: 'properties' | 'profiles',
  ownerId?: string,
): Promise<string[]> {
  const uploaded = await uploadImagesWithMeta(files, folder, ownerId);
  return uploaded.map((item) => item.url);
}

export async function deleteCloudinaryAsset(publicId: string): Promise<void> {
  if (!env.hasCloudinary || !publicId) return;
  try {
    await cloudinary.uploader.destroy(publicId, { resource_type: 'image' });
  } catch (err) {
    const { reason } = extractErrorDetails(err);
    logger.warn('Failed to delete image asset from Cloudinary', { publicId, reason });
  }
}
