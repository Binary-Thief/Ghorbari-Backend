import type mongoose from 'mongoose';
import { Notification, type NotificationType } from '../models/Notification.model';
import { ApiError } from '../utils/ApiError';
import type { PaginationMeta } from '../utils/response';

export async function createNotification(params: {
  userId: mongoose.Types.ObjectId;
  title: string;
  body: string;
  type?: NotificationType;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  await Notification.create({
    userId: params.userId,
    title: params.title,
    body: params.body,
    type: params.type ?? 'system',
    metadata: params.metadata ?? {},
  });
}

export async function listUserNotifications(
  userId: mongoose.Types.ObjectId,
  page = 1,
  limit = 20,
): Promise<{
  items: Record<string, unknown>[];
  unreadCount: number;
  meta: PaginationMeta;
}> {
  const skip = (page - 1) * limit;
  const [docs, total, unreadCount] = await Promise.all([
    Notification.find({ userId }).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments({ userId }),
    Notification.countDocuments({ userId, isRead: false }),
  ]);

  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    items: docs.map((d) => d.toJSON() as Record<string, unknown>),
    unreadCount,
    meta: {
      page,
      limit,
      total,
      totalPages,
      hasMore: page < totalPages,
    },
  };
}

export async function markNotificationRead(
  userId: mongoose.Types.ObjectId,
  notificationId: string,
): Promise<Record<string, unknown>> {
  const doc = await Notification.findOneAndUpdate(
    { _id: notificationId, userId },
    { $set: { isRead: true } },
    { new: true },
  );
  if (!doc) {
    throw new ApiError(404, 'Notification not found', 'NOT_FOUND');
  }
  return doc.toJSON() as Record<string, unknown>;
}

export async function markAllNotificationsRead(userId: mongoose.Types.ObjectId): Promise<number> {
  const res = await Notification.updateMany({ userId, isRead: false }, { $set: { isRead: true } });
  return res.modifiedCount;
}
