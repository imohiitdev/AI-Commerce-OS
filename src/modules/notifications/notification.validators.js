import { param, query } from 'express-validator';
import { NOTIFICATION_STATUS, NOTIFICATION_CHANNEL } from './notification.types.js';

/**
 * notification.validators.js — request validation for the customer
 * self-service history view and the admin history/detail views,
 * following the pattern established across every prior module.
 */

export const notificationHistoryValidators = [
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('cursor').optional().isString(),
];

export const adminNotificationHistoryValidators = [
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('cursor').optional().isString(),
  query('status').optional().isIn(Object.values(NOTIFICATION_STATUS)),
  query('channel').optional().isIn(Object.values(NOTIFICATION_CHANNEL)),
];

export const notificationIdParamValidators = [
  param('id').isMongoId().withMessage('Invalid notification id.'),
];

export default {
  notificationHistoryValidators,
  adminNotificationHistoryValidators,
  notificationIdParamValidators,
};
