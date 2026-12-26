import { Router } from 'express';
import * as reviewController from './review.controller.js';
import { validate } from '../../middlewares/validate.middleware.js';
import { authenticate, requireRole } from '../auth/auth.middleware.js';
import { ROLES } from '../auth/auth.types.js';
import {
  createReviewValidators, updateReviewValidators, reviewIdParamValidators,
  listReviewsValidators, visibilityValidators,
} from './review.validators.js';

/** review.routes.js — public reads, authenticated writes, admin moderation. */
const router = Router();
router.get('/products/:productId', validate(listReviewsValidators), reviewController.listProductReviews);
router.post('/', authenticate, validate(createReviewValidators), reviewController.createReview);
router.get('/mine', authenticate, reviewController.listMyReviews);
router.patch('/:id', authenticate, validate(updateReviewValidators), reviewController.updateReview);
router.delete('/:id', authenticate, validate(reviewIdParamValidators), reviewController.deleteReview);
router.post('/:id/helpful', authenticate, validate(reviewIdParamValidators), reviewController.markHelpful);

const adminRouter = Router();
adminRouter.patch(
  '/reviews/:id/visibility',
  authenticate, requireRole(ROLES.ADMIN), validate(visibilityValidators), reviewController.setVisibility,
);

export { adminRouter };
export default router;
