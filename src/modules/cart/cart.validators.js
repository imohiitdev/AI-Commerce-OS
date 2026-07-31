import { body, param } from 'express-validator';
import { CART_LIMITS } from './cart.types.js';

/**
 * cart.validators.js — request validation for the Cart module, following
 * the pattern established by every prior module's validators file.
 */

export const addItemValidators = [
  body('productId').isMongoId().withMessage('Invalid productId.'),
  body('variantId').optional().isMongoId().withMessage('Invalid variantId.'),
  body('quantity')
    .isInt({ min: 1, max: CART_LIMITS.MAX_QUANTITY_PER_ITEM })
    .withMessage(`quantity must be between 1 and ${CART_LIMITS.MAX_QUANTITY_PER_ITEM}.`),
];

export const updateQuantityValidators = [
  param('itemId').isMongoId().withMessage('Invalid cart item id.'),
  body('quantity')
    .isInt({ min: 1, max: CART_LIMITS.MAX_QUANTITY_PER_ITEM })
    .withMessage(`quantity must be between 1 and ${CART_LIMITS.MAX_QUANTITY_PER_ITEM}.`),
];

export const removeItemValidators = [
  param('itemId').isMongoId().withMessage('Invalid cart item id.'),
];

export default {
  addItemValidators,
  updateQuantityValidators,
  removeItemValidators,
};
