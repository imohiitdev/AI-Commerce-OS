import { body, param, query } from 'express-validator';
import { ORDER_STATUS } from './order.types.js';

/**
 * order.validators.js — request validation for the Orders module,
 * following the pattern established by every prior module's validators
 * file.
 */

const STATUS_VALUES = Object.values(ORDER_STATUS);

function addressFieldValidators(prefix, { required }) {
  const chain = (field, opts = {}) => {
    let v = body(`${prefix}.${field}`);
    if (opts.optional) v = v.optional();
    return v.trim();
  };

  return [
    required
      ? chain('line1').notEmpty().withMessage(`${prefix}.line1 is required.`)
      : chain('line1', { optional: true }),
    chain('line2', { optional: true }),
    required
      ? chain('city').notEmpty().withMessage(`${prefix}.city is required.`)
      : chain('city', { optional: true }),
    chain('state', { optional: true }),
    required
      ? chain('postalCode').notEmpty().withMessage(`${prefix}.postalCode is required.`)
      : chain('postalCode', { optional: true }),
    required
      ? chain('country').notEmpty().withMessage(`${prefix}.country is required.`)
      : chain('country', { optional: true }),
    chain('label', { optional: true }),
  ];
}

/**
 * Creates an order from the caller's current cart.
 * `billingAddress` is optional — omitted means "same as shipping,"
 * resolved by the service layer (still stored as its own snapshot).
 */
export const createOrderValidators = [
  body('shippingAddress').isObject().withMessage('shippingAddress is required.'),
  ...addressFieldValidators('shippingAddress', { required: true }),
  body('billingAddress').optional().isObject(),
  ...addressFieldValidators('billingAddress', { required: false }),
];

export const orderIdParamValidators = [param('id').isMongoId().withMessage('Invalid order id.')];

export const orderNumberParamValidators = [
  param('orderNumber').trim().notEmpty().withMessage('orderNumber is required.'),
];

export const updateOrderStatusValidators = [
  param('id').isMongoId().withMessage('Invalid order id.'),
  body('status').isIn(STATUS_VALUES).withMessage('Invalid status.'),
];

export const adminListOrdersValidators = [
  query('status').optional().isIn(STATUS_VALUES).withMessage('Invalid status.'),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('cursor').optional().isString(),
];

export const customerOrderHistoryValidators = [
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('cursor').optional().isString(),
];

export default {
  createOrderValidators,
  orderIdParamValidators,
  orderNumberParamValidators,
  updateOrderStatusValidators,
  adminListOrdersValidators,
  customerOrderHistoryValidators,
};
