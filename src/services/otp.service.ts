import type mongoose from 'mongoose';
import { env } from '../config/env';
import { type OtpPurpose, VerificationCode } from '../models/VerificationCode.model';
import { ApiError } from '../utils/ApiError';
import { generateOtpCode, hmacSha256, safeEqual } from '../utils/crypto';

function hashOtp(userId: string, purpose: OtpPurpose, code: string): string {
  return hmacSha256(`${userId}:${purpose}:${code}`, env.OTP_HMAC_SECRET);
}

export async function createOtp(
  userId: mongoose.Types.ObjectId,
  purpose: OtpPurpose,
  target: string,
  enforceCooldown = true,
): Promise<{ code: string; expiresAt: Date }> {
  if (enforceCooldown && env.OTP_RESEND_COOLDOWN_SECONDS > 0) {
    const latest = await VerificationCode.findOne({ userId, purpose }).sort({ createdAt: -1 });
    if (latest) {
      const elapsedSec = (Date.now() - latest.createdAt.getTime()) / 1000;
      if (elapsedSec < env.OTP_RESEND_COOLDOWN_SECONDS) {
        const waitSec = Math.ceil(env.OTP_RESEND_COOLDOWN_SECONDS - elapsedSec);
        throw new ApiError(
          429,
          `Please wait ${waitSec} seconds before requesting another code`,
          'OTP_COOLDOWN',
        );
      }
    }
  }

  // Invalidate any previous unconsumed codes for the same purpose
  await VerificationCode.updateMany(
    { userId, purpose, consumedAt: null },
    { $set: { consumedAt: new Date() } },
  );

  const code = generateOtpCode();
  const expiresAt = new Date(Date.now() + env.OTP_TTL_MINUTES * 60 * 1000);

  await VerificationCode.create({
    userId,
    purpose,
    target,
    codeHash: hashOtp(String(userId), purpose, code),
    expiresAt,
  });

  return { code, expiresAt };
}

export async function verifyOtp(
  userId: mongoose.Types.ObjectId,
  purpose: OtpPurpose,
  code: string,
): Promise<void> {
  const record = await VerificationCode.findOne({
    userId,
    purpose,
    consumedAt: null,
  }).sort({ createdAt: -1 });

  if (!record || record.expiresAt.getTime() < Date.now()) {
    throw new ApiError(400, 'Verification code is invalid or expired', 'INVALID_CODE');
  }

  if (record.attempts >= env.OTP_MAX_ATTEMPTS) {
    record.consumedAt = new Date();
    await record.save();
    throw new ApiError(
      400,
      'Too many failed attempts. Please request a new code.',
      'OTP_ATTEMPTS_EXCEEDED',
    );
  }

  const expectedHash = hashOtp(String(userId), purpose, code);
  if (!safeEqual(record.codeHash, expectedHash)) {
    record.attempts += 1;
    if (record.attempts >= env.OTP_MAX_ATTEMPTS) {
      record.consumedAt = new Date();
    }
    await record.save();
    throw new ApiError(400, 'Verification code is invalid or expired', 'INVALID_CODE');
  }

  record.consumedAt = new Date();
  await record.save();
}
