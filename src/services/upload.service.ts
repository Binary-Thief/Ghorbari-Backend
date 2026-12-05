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
      return await new Promise<UploadedMediaResult>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            folder: `ghorbari/${folder}`,
            resource_type: 'image',
          },
          (error, result) => {
            if (error || !result?.secure_url) {
              reject(error ?? new Error('Missing secure_url from Cloudinary'));
              return;
            }
            resolve({
              id: result.public_id,
              url: result.secure_url,
              contentType,
              size: file.buffer.length,
            });
          },
        );
        stream.end(file.buffer);
      });
    } catch (err) {
      logger.warn('Cloudinary upload failed; falling back to MongoDB media storage', {
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  // Persistent MongoDB storage fallback (works on Vercel serverless with 0 external cost)
  const saved = await Media.create({
    ...(ownerId ? { ownerId } : {}),
    folder,
    contentType,
    size: file.buffer.length,
    data: file.buffer,
  });

  const id = String(saved._id);
  return {
    id,
    url: `${env.APP_BASE_URL.replace(/\/$/, '')}/api/v1/media/${id}`,
    contentType,
    size: file.buffer.length,
  };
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
