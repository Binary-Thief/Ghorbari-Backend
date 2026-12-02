import type { Request, Response } from 'express';
import * as propertyService from '../services/property.service';
import * as userService from '../services/user.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';

export const getProfile = asyncHandler(async (req: Request, res: Response) => {
  return sendSuccess(res, { user: req.user!.toSafeJSON() }, 'Profile retrieved');
});

export const updateProfile = asyncHandler(async (req: Request, res: Response) => {
  const user = await userService.updateUserProfile(req.user!, req.body, req.file);
  return sendSuccess(res, { user }, 'Profile updated successfully');
});

export const changePassword = asyncHandler(async (req: Request, res: Response) => {
  await userService.changeUserPassword(
    req.user!,
    req.body.currentPassword,
    req.body.newPassword,
  );
  return sendSuccess(
    res,
    null,
    'Password changed successfully. Please login again with your new password.',
  );
});

export const myProperties = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
  const { items, meta } = await propertyService.listUserOwnProperties(req.user!._id, page, limit);
  return sendSuccess(res, items, 'Your property listings retrieved', 200, meta);
});

export const myFavorites = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 10));
  const { items, meta } = await propertyService.listUserFavoriteProperties(
    req.user!._id,
    page,
    limit,
  );
  return sendSuccess(res, items, 'Favorite properties retrieved', 200, meta);
});
