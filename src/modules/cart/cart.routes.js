import { Router } from 'express';
import * as cartController from './cart.controller.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { authenticate } from '../auth/auth.middleware.js';
import {
  addItemValidators,
  updateQuantityValidators,
  removeItemValidators,
} from './cart.validators.js';

/**
 * cart.routes.js — every route requires only authenticate (no admin
 * role), per this sprint's "admin-independent customer cart management"
 * scope. Path uses `itemId` (the cart line's own embedded id), not
 * `productId` as the original RAS documented — deviation flagged: the
 * RAS predates Product Variants, and a cart can hold multiple distinct
 * lines for the same product (different variants), so productId alone
 * is no longer a precise enough identifier for a single line.
 */

const router = Router();

router.get('/', authenticate, cartController.getCart);
router.post('/items', authenticate, validate(addItemValidators), cartController.addItem);
router.patch(
  '/items/:itemId',
  authenticate,
  validate(updateQuantityValidators),
  cartController.updateItemQuantity,
);
router.delete(
  '/items/:itemId',
  authenticate,
  validate(removeItemValidators),
  cartController.removeItem,
);
router.delete('/', authenticate, cartController.clearCart);

export default router;
