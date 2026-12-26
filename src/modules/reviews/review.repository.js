import { Review } from './review.model.js';
import { Order } from '../orders/order.model.js';
import { Product } from '../products/product.model.js';
import { REVIEW_STATUS, REVIEWABLE_ORDER_STATUSES } from './review.types.js';

/** Sole data access for Reviews. Called exclusively by review.service.js
 *  (plus the AI review-summary read, which is read-only). */

export async function createReview(data) {
  return Review.create(data);
}

export async function findReviewById(id) {
  return Review.findById(id);
}

export async function findReviewByProductAndUser(productId, userId) {
  return Review.findOne({ productId, userId });
}

export async function updateReview(id, data) {
  return Review.findByIdAndUpdate(id, data, { new: true, runValidators: true });
}

export async function deleteReview(id) {
  return Review.findByIdAndDelete(id);
}

export async function listPublishedReviewsForProduct(productId, limit = 20, skip = 0) {
  return Review.find({ productId, status: REVIEW_STATUS.PUBLISHED })
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit)
    .lean();
}

export async function countPublishedReviewsForProduct(productId) {
  return Review.countDocuments({ productId, status: REVIEW_STATUS.PUBLISHED });
}

export async function listReviewsForUser(userId) {
  return Review.find({ userId }).sort({ createdAt: -1 }).lean();
}

/** The verified-purchase proof: buyer's own reviewable order containing the product. */
export async function findVerifiedPurchaseOrder(userId, productId) {
  return Order.findOne({
    userId,
    status: { $in: REVIEWABLE_ORDER_STATUSES },
    'items.productId': productId,
  }).sort({ createdAt: -1 });
}

export async function aggregateProductRatings(productId) {
  const rows = await Review.aggregate([
    { $match: { productId, status: REVIEW_STATUS.PUBLISHED } },
    { $group: { _id: null, average: { $avg: '$rating' }, count: { $sum: 1 } } },
  ]);
  if (!rows.length) return { ratingAverage: 0, ratingCount: 0 };
  return { ratingAverage: Math.round(rows[0].average * 10) / 10, ratingCount: rows[0].count };
}

/** Denormalised aggregate on Product so catalog reads stay cheap. */
export async function syncProductRating(productId) {
  const { ratingAverage, ratingCount } = await aggregateProductRatings(productId);
  await Product.findByIdAndUpdate(productId, { ratingAverage, ratingCount });
  return { ratingAverage, ratingCount };
}

export default {
  createReview, findReviewById, findReviewByProductAndUser, updateReview, deleteReview,
  listPublishedReviewsForProduct, countPublishedReviewsForProduct, listReviewsForUser,
  findVerifiedPurchaseOrder, aggregateProductRatings, syncProductRating,
};
