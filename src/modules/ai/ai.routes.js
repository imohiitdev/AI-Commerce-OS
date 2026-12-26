import { Router } from 'express';
import * as aiController from './ai.controller.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { authenticate, requireRole } from '../auth/auth.middleware.js';
import { ROLES } from '../auth/auth.types.js';
import {
  productDescriptionValidators,
  supportReplyValidators,
  productIdParamValidators,
} from './ai.validators.js';

/**
 * ai.routes.js — AI Gateway (Sprint 12).
 * Write-ish generation endpoints require auth (they cost money with a
 * real provider); product descriptions are admin-only. Read-only
 * status / recommendations / review summary are public.
 */
const router = Router();

router.get('/status', aiController.getStatus);
router.post(
  '/product-description',
  authenticate,
  requireRole(ROLES.ADMIN),
  validate(productDescriptionValidators),
  aiController.productDescription,
);
router.post('/support-reply', authenticate, validate(supportReplyValidators), aiController.supportReply);
router.get('/products/:productId/review-summary', validate(productIdParamValidators), aiController.reviewSummary);
router.get('/products/:productId/recommendations', validate(productIdParamValidators), aiController.recommendations);

export default router;
