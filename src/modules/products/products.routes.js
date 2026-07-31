import { Router } from 'express';
import * as productsController from './products.controller.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { authenticate, requireRole } from '../auth/auth.middleware.js';
import { ROLES } from '../auth/auth.types.js';
import {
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
} from './products.validators.js';

/**
 * products.routes.js — public browsing (no auth) plus admin CRUD
 * (authenticate + requireRole(ADMIN), both built in Sprint 2 and
 * unmodified here). Four routers, mirroring users.routes.js's pattern.
 */

// ---- Public: Products ----
const productsRouter = Router();
productsRouter.get('/', validate(searchProductsValidators), productsController.searchProducts);
productsRouter.get(
  '/:slug',
  validate(productSlugParamValidators),
  productsController.getPublicProduct,
);

// ---- Public: Categories ----
const categoriesRouter = Router();
categoriesRouter.get('/', productsController.listCategories);

// ---- Public: Brands ----
const brandsRouter = Router();
brandsRouter.get('/', productsController.listBrands);

// ---- Admin ----
const adminRouter = Router();

adminRouter.get(
  '/products',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(adminListProductsValidators),
  productsController.adminListProducts,
);
adminRouter.post(
  '/products',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(createProductValidators),
  productsController.createProduct,
);
adminRouter.get(
  '/products/:id',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(productIdParamValidators),
  productsController.getProductByIdAdmin,
);
adminRouter.patch(
  '/products/:id',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate([...productIdParamValidators, ...updateProductValidators]),
  productsController.updateProduct,
);
adminRouter.delete(
  '/products/:id',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(productIdParamValidators),
  productsController.archiveProduct,
);

adminRouter.post(
  '/categories',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(createCategoryValidators),
  productsController.createCategory,
);
adminRouter.patch(
  '/categories/:id',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate([...categoryIdParamValidators, ...updateCategoryValidators]),
  productsController.updateCategory,
);
adminRouter.delete(
  '/categories/:id',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(categoryIdParamValidators),
  productsController.archiveCategory,
);

adminRouter.post(
  '/brands',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(createBrandValidators),
  productsController.createBrand,
);
adminRouter.patch(
  '/brands/:id',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate([...brandIdParamValidators, ...updateBrandValidators]),
  productsController.updateBrand,
);
adminRouter.delete(
  '/brands/:id',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(brandIdParamValidators),
  productsController.archiveBrand,
);

export { categoriesRouter, brandsRouter, adminRouter };
export default productsRouter;
