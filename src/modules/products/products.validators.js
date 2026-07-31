import { body, param, query } from 'express-validator';
import { PRODUCT_STATUS } from './products.types.js';

/**
 * products.validators.js — request validation for Products, Categories,
 * and Brands, following the pattern established by auth.validators.js
 * and users.validators.js.
 */

const STATUS_VALUES = Object.values(PRODUCT_STATUS);

// ============================================================
// Products
// ============================================================

export const createProductValidators = [
  body('name').trim().notEmpty().withMessage('name is required.').isLength({ max: 200 }),
  body('slug')
    .trim()
    .notEmpty()
    .withMessage('slug is required.')
    .bail()
    .isSlug()
    .withMessage('slug must be URL-safe.'),
  body('description').optional().trim().isLength({ max: 5000 }),
  body('categoryId').isMongoId().withMessage('Invalid categoryId.'),
  body('brandId').optional().isMongoId().withMessage('Invalid brandId.'),
  body('basePrice')
    .isInt({ min: 0 })
    .withMessage('basePrice must be a non-negative integer (minor units).'),
  body('currency')
    .optional()
    .isLength({ min: 3, max: 3 })
    .withMessage('currency must be a 3-letter code.'),
  body('status').optional().isIn(STATUS_VALUES).withMessage('Invalid status.'),
  body('images').optional().isArray(),
  body('images.*.url').optional().isURL().withMessage('Each image must have a valid url.'),
  body('images.*.isPrimary').optional().isBoolean(),
  body('images.*.order').optional().isInt(),
  body('variants').optional().isArray(),
  body('variants.*.sku').optional().trim().notEmpty().withMessage('Variant sku is required.'),
  body('variants.*.priceOverride').optional().isInt({ min: 0 }),
  body('variants.*.isDefault').optional().isBoolean(),
  body('variantAttributes').optional().isArray(),
  body('searchKeywords').optional().isArray(),
];

export const updateProductValidators = [
  body('name').optional().trim().notEmpty().isLength({ max: 200 }),
  body('slug').optional().trim().isSlug().withMessage('slug must be URL-safe.'),
  body('description').optional().trim().isLength({ max: 5000 }),
  body('categoryId').optional().isMongoId().withMessage('Invalid categoryId.'),
  body('brandId').optional().isMongoId().withMessage('Invalid brandId.'),
  body('basePrice')
    .optional()
    .isInt({ min: 0 })
    .withMessage('basePrice must be a non-negative integer.'),
  body('currency').optional().isLength({ min: 3, max: 3 }),
  body('status').optional().isIn(STATUS_VALUES).withMessage('Invalid status.'),
  body('images').optional().isArray(),
  body('variants').optional().isArray(),
  body('variantAttributes').optional().isArray(),
  body('searchKeywords').optional().isArray(),
];

export const productIdParamValidators = [
  param('id').isMongoId().withMessage('Invalid product id.'),
];

export const productSlugParamValidators = [
  param('slug').trim().notEmpty().withMessage('slug is required.'),
];

export const searchProductsValidators = [
  query('q').optional().trim().isLength({ max: 200 }),
  query('categoryId').optional().isMongoId().withMessage('Invalid categoryId.'),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('cursor').optional().isString(),
];

export const adminListProductsValidators = [
  query('status').optional().isIn(STATUS_VALUES).withMessage('Invalid status.'),
  query('categoryId').optional().isMongoId().withMessage('Invalid categoryId.'),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('cursor').optional().isString(),
];

// ============================================================
// Categories
// ============================================================

export const createCategoryValidators = [
  body('name').trim().notEmpty().withMessage('name is required.').isLength({ max: 100 }),
  body('slug').trim().notEmpty().withMessage('slug is required.').bail().isSlug(),
  body('parentCategoryId').optional().isMongoId().withMessage('Invalid parentCategoryId.'),
];

export const updateCategoryValidators = [
  body('name').optional().trim().notEmpty().isLength({ max: 100 }),
  body('slug').optional().trim().isSlug(),
  body('parentCategoryId')
    .optional({ nullable: true })
    .isMongoId()
    .withMessage('Invalid parentCategoryId.'),
];

export const categoryIdParamValidators = [
  param('id').isMongoId().withMessage('Invalid category id.'),
];

// ============================================================
// Brands
// ============================================================

export const createBrandValidators = [
  body('name').trim().notEmpty().withMessage('name is required.').isLength({ max: 100 }),
  body('slug').trim().notEmpty().withMessage('slug is required.').bail().isSlug(),
];

export const updateBrandValidators = [
  body('name').optional().trim().notEmpty().isLength({ max: 100 }),
  body('slug').optional().trim().isSlug(),
];

export const brandIdParamValidators = [param('id').isMongoId().withMessage('Invalid brand id.')];

export default {
  createProductValidators,
  updateProductValidators,
  productIdParamValidators,
  productSlugParamValidators,
  searchProductsValidators,
  adminListProductsValidators,
  createCategoryValidators,
  updateCategoryValidators,
  categoryIdParamValidators,
  createBrandValidators,
  updateBrandValidators,
  brandIdParamValidators,
};
