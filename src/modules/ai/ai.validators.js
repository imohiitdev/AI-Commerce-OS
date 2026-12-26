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



export const seoValidators = [
  body('name').isString().trim().notEmpty().isLength({ max: 200 }),
  body('category').optional().isString().trim().isLength({ max: 100 }),
  body('features').optional().isArray({ max: 20 }), body('features.*').optional().isString().isLength({ max: 200 }),
  body('keywords').optional().isArray({ max: 20 }), body('keywords.*').optional().isString().isLength({ max: 80 }),
];
export const tagsValidators = [
  body('name').isString().trim().notEmpty().isLength({ max: 200 }),
  body('category').optional().isString().trim().isLength({ max: 100 }),
  body('description').optional().isString().isLength({ max: 2000 }),
];
export const categoryValidators = [
  body('name').isString().trim().notEmpty().isLength({ max: 200 }),
  body('description').optional().isString().isLength({ max: 2000 }),
  body('categories').isArray({ min: 1, max: 100 }), body('categories.*').isString().trim().notEmpty().isLength({ max: 100 }),
];
export const translationValidators = [
  body('text').isString().trim().notEmpty().isLength({ max: 5000 }),
  body('targetLanguage').isString().trim().notEmpty().isLength({ max: 50 }),
  body('sourceLanguage').optional().isString().trim().isLength({ max: 50 }),
];
export const moderationValidators = [body('text').isString().trim().notEmpty().isLength({ max: 5000 })];
export const chatValidators = [
  body('message').isString().trim().notEmpty().isLength({ max: 2000 }),
  body('storeName').optional().isString().trim().isLength({ max: 100 }),
  body('catalogContext').optional().isString().isLength({ max: 4000 }),
  body('history').optional().isArray({ max: 20 }),
  body('history.*.role').optional().isIn(['customer', 'assistant']),
  body('history.*.content').optional().isString().isLength({ max: 2000 }),
];
export default { productDescriptionValidators, supportReplyValidators, productIdParamValidators, seoValidators, tagsValidators, categoryValidators, translationValidators, moderationValidators, chatValidators };
