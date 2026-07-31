import { Router } from 'express';
import * as paymentController from './payment.controller.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { authenticate } from '../auth/auth.middleware.js';
import {
  createPaymentIntentValidators,
  paymentIdParamValidators,
  paymentHistoryValidators,
} from './payment.validators.js';

/**
 * payment.routes.js — every route requires only authenticate. This
 * sprint's scope lists no "Admin Payment Management" (unlike Sprints
 * 4/5/7), so no admin routes are added here — every endpoint is
 * customer-facing and self-service, scoped to the owning user via the
 * service layer's ownership checks.
 */

const router = Router();

router.post(
  '/',
  authenticate,
  validate(createPaymentIntentValidators),
  paymentController.createPaymentIntent,
);
router.patch(
  '/:id/confirm',
  authenticate,
  validate(paymentIdParamValidators),
  paymentController.confirmPayment,
);
router.get(
  '/',
  authenticate,
  validate(paymentHistoryValidators),
  paymentController.getPaymentHistory,
);
router.get(
  '/:id/audit',
  authenticate,
  validate(paymentIdParamValidators),
  paymentController.getPaymentAuditTrail,
);

export default router;
