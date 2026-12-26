import { body, param } from 'express-validator';

export const productDescriptionValidators = [
  body('name').isString().trim().notEmpty().isLength({ max: 200 }),
  body('category').optional().isString().trim().isLength({ max: 100 }),
  body('features').optional().isArray({ max: 20 }),
  body('features.*').optional().isString().trim().isLength({ max: 200 }),
  body('tone').optional().isIn(['friendly', 'premium', 'playful', 'minimal']),
];

export const supportReplyValidators = [
  body('customerMessage').isString().trim().notEmpty().isLength({ max: 2000 }),
  body('orderStatus').optional().isString().trim().isLength({ max: 50 }),
  body('storeName').optional().isString().trim().isLength({ max: 100 }),
];

export const productIdParamValidators = [param('productId').isMongoId()];

export default { productDescriptionValidators, supportReplyValidators, productIdParamValidators };
