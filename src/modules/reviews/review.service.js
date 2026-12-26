/**
 * review.service.js — Reviews & Ratings orchestration (Sprint 11).
 * Rules: verified purchase only, one review per buyer per product,
 * owner-only edit/delete, admin can hide. Every mutation re-syncs the
 * product's denormalised rating aggregate.
 */
import * as repo from './review.repository.js';
import { toReviewDto, aggregateRatings, REVIEW_STATUS } from './review.types.js';
import { ApiError, NotFoundError, ForbiddenError } from '../../utils/ApiError.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

export async function createReview(userId, { productId, rating, title, body }) {
  const order = await repo.findVerifiedPurchaseOrder(userId, productId);
  if (!order) {
    throw new ApiError(
      HTTP_STATUS.FORBIDDEN,
      ERROR_CODES.FORBIDDEN,
      'Only verified buyers can review this product. No qualifying order was found.',
    );
  }
  const existing = await repo.findReviewByProductAndUser(productId, userId);
  if (existing) {
    throw new ApiError(HTTP_STATUS.CONFLICT, ERROR_CODES.DUPLICATE_REVIEW, 'You have already reviewed this product. Edit your existing review instead.');
  }
  const review = await repo.createReview({
    productId, userId, orderId: order._id, rating, title, body, verifiedPurchase: true,
  });
  await repo.syncProductRating(productId);
  return toReviewDto(review);
}

export async function listProductReviews(productId, { limit = 20, page = 1 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 100);
  const safePage = Math.max(Number(page) || 1, 1);
  const [reviews, total] = await Promise.all([
    repo.listPublishedReviewsForProduct(productId, safeLimit, (safePage - 1) * safeLimit),
    repo.countPublishedReviewsForProduct(productId),
  ]);
  const all = await repo.listPublishedReviewsForProduct(productId, 1000, 0);
  return {
    reviews: reviews.map((r) => toReviewDto({ ...r, _id: r._id })),
    summary: aggregateRatings(all.map((r) => r.rating)),
    pagination: { page: safePage, limit: safeLimit, total },
  };
}

async function getOwnedReview(userId, reviewId) {
  const review = await repo.findReviewById(reviewId);
  if (!review) throw new NotFoundError('Review not found.');
  if (review.userId.toString() !== String(userId)) {
    throw new ForbiddenError('You can only modify your own review.');
  }
  return review;
}

export async function updateOwnReview(userId, reviewId, { rating, title, body }) {
  const review = await getOwnedReview(userId, reviewId);
  const updated = await repo.updateReview(reviewId, { rating, title, body });
  await repo.syncProductRating(review.productId);
  return toReviewDto(updated);
}

export async function deleteOwnReview(userId, reviewId) {
  const review = await getOwnedReview(userId, reviewId);
  await repo.deleteReview(reviewId);
  await repo.syncProductRating(review.productId);
  return { deleted: true };
}

export async function markHelpful(userId, reviewId) {
  const review = await repo.findReviewById(reviewId);
  if (!review || review.status !== REVIEW_STATUS.PUBLISHED) throw new NotFoundError('Review not found.');
  if (review.userId.toString() === String(userId)) {
    throw new ApiError(HTTP_STATUS.BAD_REQUEST, ERROR_CODES.VALIDATION_ERROR, 'You cannot mark your own review helpful.');
  }
  const already = review.helpfulBy.some((id) => id.toString() === String(userId));
  if (!already) {
    review.helpfulBy.push(userId);
    review.helpfulCount = review.helpfulBy.length;
    await review.save();
  }
  return toReviewDto(review);
}

export async function setReviewVisibility(reviewId, status) {
  const review = await repo.findReviewById(reviewId);
  if (!review) throw new NotFoundError('Review not found.');
  const updated = await repo.updateReview(reviewId, { status });
  await repo.syncProductRating(review.productId);
  return toReviewDto(updated);
}

export async function listMyReviews(userId) {
  const reviews = await repo.listReviewsForUser(userId);
  return reviews.map((r) => toReviewDto(r));
}

export default {
  createReview, listProductReviews, updateOwnReview, deleteOwnReview,
  markHelpful, setReviewVisibility, listMyReviews,
};
