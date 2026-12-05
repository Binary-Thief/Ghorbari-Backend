import { v2 as cloudinary } from 'cloudinary';
import { env } from '../config/env';
import { Media } from '../models/Media.model';
import { ApiError } from '../utils/ApiError';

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

export async function uploadImage(
  file: Express.Multer.File,
  folder: 'properties' | 'profiles',
  ownerId?: string,
): Promise<string> {
  const contentType = detectImageMime(file.buffer);
  if (!contentType) {
    throw new ApiError(
      400,
      'Invalid or corrupted image file. Only JPEG, PNG, and WebP are supported.',
      'INVALID_IMAGE_SIGNATURE',
    );
  }

  if (env.hasCloudinary) {
    return new Promise<string>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `ghorbari/${folder}`,
          resource_type: 'image',
        },
        (error, result) => {
          if (error || !result?.secure_url) {
            reject(new ApiError(502, 'Image upload failed', 'UPLOAD_FAILED'));
            return;
          }
          resolve(result.secure_url);
        },
      );
      stream.end(file.buffer);
    });
  }

  // Persistent MongoDB storage fallback (works on Vercel serverless with 0 external cost)
  const saved = await Media.create({
    ...(ownerId ? { ownerId } : {}),
    folder,
    contentType,
    size: file.buffer.length,
    data: file.buffer,
  });

  return `${env.APP_BASE_URL.replace(/\/$/, '')}/api/v1/media/${saved._id}`;
}

export async function uploadImages(
  files: Express.Multer.File[],
  folder: 'properties' | 'profiles',
  ownerId?: string,
): Promise<string[]> {
  return Promise.all(files.map((file) => uploadImage(file, folder, ownerId)));
}
