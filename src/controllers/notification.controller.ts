import type { Request, Response } from 'express';
import * as notificationService from '../services/notification.service';
import { asyncHandler } from '../utils/asyncHandler';
import { sendSuccess } from '../utils/response';

export const list = asyncHandler(async (req: Request, res: Response) => {
  const page = Math.max(1, Number(req.query.page) || 1);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));
  const result = await notificationService.listUserNotifications(req.user!._id, page, limit);
  return sendSuccess(
    res,
    { notifications: result.items, unreadCount: result.unreadCount },
    'Notifications retrieved',
    200,
    result.meta,
  );
});

export const markRead = asyncHandler(async (req: Request, res: Response) => {
  const notification = await notificationService.markNotificationRead(
    req.user!._id,
    String(req.params.id),
  );
  return sendSuccess(res, notification, 'Notification marked as read');
});

export const markAllRead = asyncHandler(async (req: Request, res: Response) => {
  const updatedCount = await notificationService.markAllNotificationsRead(req.user!._id);
  return sendSuccess(res, { updatedCount }, 'All notifications marked as read');
});
