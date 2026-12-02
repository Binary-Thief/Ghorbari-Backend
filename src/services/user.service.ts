import { type IUserDocument, User } from '../models/User.model';
import { ApiError } from '../utils/ApiError';
import { hashPassword, verifyPassword } from '../utils/password';
import { normalizePhone } from '../utils/phone';
import { revokeAllUserSessions } from './token.service';
import { uploadImage } from './upload.service';

export async function updateUserProfile(
  user: IUserDocument,
  input: {
    fullName?: string;
    phone?: string;
    language?: 'en' | 'bn';
    profilePhoto?: string;
  },
  photoFile?: Express.Multer.File,
): Promise<Record<string, unknown>> {
  if (input.fullName) {
    user.fullName = input.fullName.trim();
  }

  if (input.language) {
    user.language = input.language;
  }

  if (input.phone) {
    const normalized = normalizePhone(input.phone);
    if (!normalized) {
      throw new ApiError(400, 'Please enter a valid phone number', 'INVALID_PHONE');
    }
    if (normalized !== user.phone) {
      const taken = await User.exists({ phone: normalized, _id: { $ne: user._id } });
      if (taken) {
        throw new ApiError(409, 'This phone number is already in use', 'PHONE_TAKEN');
      }
      user.phone = normalized;
      user.isPhoneVerified = false;
    }
  }

  if (photoFile) {
    user.profilePhoto = await uploadImage(photoFile, 'profiles');
  } else if (input.profilePhoto) {
    user.profilePhoto = input.profilePhoto;
  }

  await user.save();
  return user.toSafeJSON();
}

export async function changeUserPassword(
  user: IUserDocument,
  currentPassword: string,
  newPassword: string,
): Promise<void> {
  if (!user.passwordHash) {
    throw new ApiError(
      400,
      'Password login is not enabled for this Google account',
      'PASSWORD_NOT_SET',
    );
  }

  const valid = await verifyPassword(currentPassword, user.passwordHash);
  if (!valid) {
    throw new ApiError(400, 'Current password is incorrect', 'INVALID_PASSWORD');
  }

  user.passwordHash = await hashPassword(newPassword);
  user.passwordChangedAt = new Date();
  await user.save();

  await revokeAllUserSessions(user._id);
}
