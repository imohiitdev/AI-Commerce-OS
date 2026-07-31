import { Router } from 'express';
import * as inventoryController from './inventory.controller.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { authenticate, requireRole } from '../auth/auth.middleware.js';
import { ROLES } from '../auth/auth.types.js';
import {
  createInventoryValidators,
  inventoryIdParamValidators,
  productIdParamValidators,
  adjustStockValidators,
  reservationAmountValidators,
  updateThresholdValidators,
} from './inventory.validators.js';

/**
 * inventory.routes.js — Admin Inventory Management this sprint means
 * EVERY route requires authenticate + requireRole(ADMIN); there is no
 * public-facing inventory endpoint (customers see stock only indirectly
 * via Product's stockDisplayStatus, once Products is wired to read it).
 */

const router = Router();

router.post(
  '/',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(createInventoryValidators),
  inventoryController.createInventory,
);
router.get('/low-stock', authenticate, requireRole(ROLES.ADMIN), inventoryController.listLowStock);
router.get(
  '/sku/:sku',
  authenticate,
  requireRole(ROLES.ADMIN),
  inventoryController.getInventoryBySku,
);
router.get(
  '/product/:productId',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(productIdParamValidators),
  inventoryController.getInventoryForProduct,
);
router.get(
  '/product/:productId/history',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(productIdParamValidators),
  inventoryController.getProductAdjustmentHistory,
);
router.patch(
  '/:id/adjust',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(adjustStockValidators),
  inventoryController.adjustStock,
);
router.patch(
  '/:id/reserve',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(reservationAmountValidators),
  inventoryController.reserveStock,
);
router.patch(
  '/:id/release-reservation',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(reservationAmountValidators),
  inventoryController.releaseReservation,
);
router.patch(
  '/:id/threshold',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(updateThresholdValidators),
  inventoryController.updateLowStockThreshold,
);
router.get(
  '/:id/history',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(inventoryIdParamValidators),
  inventoryController.getAdjustmentHistory,
);

export default router;
