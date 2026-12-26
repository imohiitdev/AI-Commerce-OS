/**
 * review.types.js — Sprint 11 (Reviews & Ratings) foundational shapes.
 * A review exists only for a verified purchase: the service checks the
 * buyer's own delivered/fulfilled/paid order actually contains the
 * product before a review can be created.
 */
export const REVIEW_STATUS = Object.freeze({
  PUBLISHED: 'published',
  HIDDEN: 'hidden',
});

/** Order statuses that count as a verified purchase for reviewing. */
export const REVIEWABLE_ORDER_STATUSES = Object.freeze(['paid', 'fulfilled', 'delivered']);

export function toReviewDto(doc) {
  return {
    id: doc._id.toString(),
    productId: doc.productId.toString(),
    userId: doc.userId.toString(),
    orderId: doc.orderId.toString(),
    rating: doc.rating,
    title: doc.title,
    body: doc.body,
    status: doc.status,
    verifiedPurchase: doc.verifiedPurchase,
    helpfulCount: doc.helpfulCount,
    createdAt: doc.createdAt ? doc.createdAt.toISOString() : undefined,
    updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : undefined,
  };
}

/** Pure aggregation helper — exported for unit tests. */
export function aggregateRatings(ratings) {
  if (!ratings.length) return { ratingAverage: 0, ratingCount: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } };
  const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;
  for (const r of ratings) { distribution[r] = (distribution[r] || 0) + 1; sum += r; }
  return {
    ratingAverage: Math.round((sum / ratings.length) * 10) / 10,
    ratingCount: ratings.length,
    distribution,
  };
}

export default { REVIEW_STATUS, REVIEWABLE_ORDER_STATUSES, toReviewDto, aggregateRatings };
