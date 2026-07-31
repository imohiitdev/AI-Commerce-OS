import { Router } from 'express';
import * as orderController from './order.controller.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { authenticate, requireRole } from '../auth/auth.middleware.js';
import { ROLES } from '../auth/auth.types.js';
import {
  createOrderValidators,
  orderIdParamValidators,
  orderNumberParamValidators,
  updateOrderStatusValidators,
  adminListOrdersValidators,
  customerOrderHistoryValidators,
} from './order.validators.js';

/**
 * order.routes.js — customer routes require only authenticate; admin
 * routes additionally require requireRole(ADMIN). Both use the
 * unmodified Sprint 2 middleware.
 *
 * Customer single-order lookup uses :orderNumber (a string, validated
 * with orderNumberParamValidators), matching the repository's scoped
 * findByOrderNumberForUser design — NOT :id / orderIdParamValidators,
 * which is reserved for the admin-facing route (an internal Mongo ID,
 * appropriate for an admin tool, not a customer-facing identifier).
 */

const router = Router();

router.post('/', authenticate, validate(createOrderValidators), orderController.createOrder);
router.get(
  '/',
  authenticate,
  validate(customerOrderHistoryValidators),
  orderController.listMyOrders,
);
router.get(
  '/:orderNumber',
  authenticate,
  validate(orderNumberParamValidators),
  orderController.getMyOrderByNumber,
);

const adminRouter = Router();
adminRouter.get(
  '/',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(adminListOrdersValidators),
  orderController.adminListOrders,
);
adminRouter.get(
  '/:id',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(orderIdParamValidators),
  orderController.adminGetOrder,
);
adminRouter.patch(
  '/:id/status',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(updateOrderStatusValidators),
  orderController.adminUpdateOrderStatus,
);

export { adminRouter };
export default router;
