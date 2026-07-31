import { body, param, query } from 'express-validator';

/**
 * payment.validators.js — request validation for the Payments module,
 * following the pattern established by every prior module's validators
 * file.
 */

export const createPaymentIntentValidators = [
  body('orderId').isMongoId().withMessage('Invalid orderId.'),
  body('idempotencyKey')
    .trim()
    .notEmpty()
    .withMessage('idempotencyKey is required.')
    .bail()
    .isLength({ min: 8, max: 200 })
    .withMessage('idempotencyKey must be between 8 and 200 characters.'),
];

export const paymentIdParamValidators = [
  param('id').isMongoId().withMessage('Invalid payment id.'),
];

export const paymentHistoryValidators = [
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('cursor').optional().isString(),
];

export default {
  createPaymentIntentValidators,
  paymentIdParamValidators,
  paymentHistoryValidators,
};
