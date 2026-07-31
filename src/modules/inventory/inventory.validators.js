import { body, param } from 'express-validator';
import { STOCK_ADJUSTMENT_REASON } from './inventory.types.js';

const REASON_VALUES = Object.values(STOCK_ADJUSTMENT_REASON);

export const createInventoryValidators = [
  body('productId').isMongoId().withMessage('Invalid productId.'),
  body('sku').trim().notEmpty().withMessage('sku is required.'),
  body('stockQuantity').optional().isInt({ min: 0 }),
  body('lowStockThreshold').optional().isInt({ min: 0 }),
];

export const inventoryIdParamValidators = [
  param('id').isMongoId().withMessage('Invalid inventory id.'),
];

export const productIdParamValidators = [
  param('productId').isMongoId().withMessage('Invalid productId.'),
];

export const adjustStockValidators = [
  param('id').isMongoId().withMessage('Invalid inventory id.'),
  body('delta').isInt().withMessage('delta must be a whole number.'),
  body('reason').isIn(REASON_VALUES).withMessage('Invalid reason.'),
];

export const reservationAmountValidators = [
  param('id').isMongoId().withMessage('Invalid inventory id.'),
  body('amount').isInt({ min: 1 }).withMessage('amount must be a positive whole number.'),
];

export const updateThresholdValidators = [
  param('id').isMongoId().withMessage('Invalid inventory id.'),
  body('lowStockThreshold')
    .isInt({ min: 0 })
    .withMessage('lowStockThreshold must be a non-negative whole number.'),
];

export default {
  createInventoryValidators,
  inventoryIdParamValidators,
  productIdParamValidators,
  adjustStockValidators,
  reservationAmountValidators,
  updateThresholdValidators,
};
