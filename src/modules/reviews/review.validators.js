import { body, param, query } from 'express-validator';

export const createReviewValidators = [
  body('productId').isMongoId(),
  body('rating').isInt({ min: 1, max: 5 }),
  body('title').optional().isString().trim().isLength({ max: 120 }),
  body('body').optional().isString().trim().isLength({ max: 2000 }),
];

export const updateReviewValidators = [
  param('id').isMongoId(),
  body('rating').optional().isInt({ min: 1, max: 5 }),
  body('title').optional().isString().trim().isLength({ max: 120 }),
  body('body').optional().isString().trim().isLength({ max: 2000 }),
];

export const reviewIdParamValidators = [param('id').isMongoId()];
export const productIdParamValidators = [param('productId').isMongoId()];

export const listReviewsValidators = [
  param('productId').isMongoId(),
  query('limit').optional().isInt({ min: 1, max: 100 }),
  query('page').optional().isInt({ min: 1 }),
];

export const visibilityValidators = [
  param('id').isMongoId(),
  body('status').isIn(['published', 'hidden']),
];

export default {
  createReviewValidators, updateReviewValidators, reviewIdParamValidators,
  productIdParamValidators, listReviewsValidators, visibilityValidators,
};
