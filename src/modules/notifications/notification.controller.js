import { notificationService } from './notification.service.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { NotFoundError } from '../../utils/ApiError.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

export const getMyNotifications = asyncHandler(async (req, res) => {
  const { notifications, nextCursor } = await notificationService.getHistoryForUser(req.user.id, {
    limit: req.query.limit,
    cursor: req.query.cursor,
  });
  sendSuccess(res, HTTP_STATUS.OK, notifications, {
    pagination: { limit: req.query.limit || 20, nextCursor },
  });
});

export const getAllNotifications = asyncHandler(async (req, res) => {
  const { notifications, nextCursor } = await notificationService.getAllHistory({
    status: req.query.status,
    channel: req.query.channel,
    limit: req.query.limit,
    cursor: req.query.cursor,
  });
  sendSuccess(res, HTTP_STATUS.OK, notifications, {
    pagination: { limit: req.query.limit || 20, nextCursor },
  });
});

export const getNotificationById = asyncHandler(async (req, res) => {
  const notification = await notificationService.getNotificationById(req.params.id);
  if (!notification) {
    throw new NotFoundError('Notification not found.');
  }
  sendSuccess(res, HTTP_STATUS.OK, notification);
});

export default {
  getMyNotifications,
  getAllNotifications,
  getNotificationById,
};
