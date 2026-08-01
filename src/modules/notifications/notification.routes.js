import { Router } from 'express';
import * as notificationController from './notification.controller.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { authenticate, requireRole } from '../auth/auth.middleware.js';
import { ROLES } from '../auth/auth.types.js';
import {
  notificationHistoryValidators,
  adminNotificationHistoryValidators,
  notificationIdParamValidators,
} from './notification.validators.js';

/**
 * notification.routes.js
 *
 * Customer route: a user's own notification history only.
 * Admin routes additionally require requireRole(ADMIN) — full history
 * across all users, plus single-notification detail (which could
 * contain any user's data, so it is admin-only, never customer-facing).
 */

const router = Router();

router.get(
  '/',
  authenticate,
  validate(notificationHistoryValidators),
  notificationController.getMyNotifications,
);

const adminRouter = Router();

adminRouter.get(
  '/',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(adminNotificationHistoryValidators),
  notificationController.getAllNotifications,
);
adminRouter.get(
  '/:id',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(notificationIdParamValidators),
  notificationController.getNotificationById,
);

export { adminRouter };
export default router;
