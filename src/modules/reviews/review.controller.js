import * as reviewService from './review.service.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

export const createReview = asyncHandler(async (req, res) => {
  const review = await reviewService.createReview(req.user.id, req.body);
  sendSuccess(res, HTTP_STATUS.CREATED, review);
});

export const listProductReviews = asyncHandler(async (req, res) => {
  const result = await reviewService.listProductReviews(req.params.productId, req.query);
  sendSuccess(res, HTTP_STATUS.OK, result.reviews, { summary: result.summary, pagination: result.pagination });
});

export const listMyReviews = asyncHandler(async (req, res) => {
  sendSuccess(res, HTTP_STATUS.OK, await reviewService.listMyReviews(req.user.id));
});

export const updateReview = asyncHandler(async (req, res) => {
  sendSuccess(res, HTTP_STATUS.OK, await reviewService.updateOwnReview(req.user.id, req.params.id, req.body));
});

export const deleteReview = asyncHandler(async (req, res) => {
  sendSuccess(res, HTTP_STATUS.OK, await reviewService.deleteOwnReview(req.user.id, req.params.id));
});

export const markHelpful = asyncHandler(async (req, res) => {
  sendSuccess(res, HTTP_STATUS.OK, await reviewService.markHelpful(req.user.id, req.params.id));
});

export const setVisibility = asyncHandler(async (req, res) => {
  sendSuccess(res, HTTP_STATUS.OK, await reviewService.setReviewVisibility(req.params.id, req.body.status));
});

export default { createReview, listProductReviews, listMyReviews, updateReview, deleteReview, markHelpful, setVisibility };
