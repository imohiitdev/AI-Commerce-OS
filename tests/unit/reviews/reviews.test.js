import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { aggregateRatings, REVIEWABLE_ORDER_STATUSES, toReviewDto } from '../../../src/modules/reviews/review.types.js';
import { Review } from '../../../src/modules/reviews/review.model.js';

describe('rating aggregation', () => {
  it('empty set is zeroed', () => {
    assert.deepEqual(aggregateRatings([]), {
      ratingAverage: 0, ratingCount: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
    });
  });
  it('averages to one decimal with distribution', () => {
    const r = aggregateRatings([5, 4, 5, 1]);
    assert.equal(r.ratingAverage, 3.8);
    assert.equal(r.ratingCount, 4);
    assert.equal(r.distribution[5], 2);
    assert.equal(r.distribution[1], 1);
  });
});

describe('review rules', () => {
  it('only paid/fulfilled/delivered orders are reviewable', () => {
    assert.deepEqual([...REVIEWABLE_ORDER_STATUSES], ['paid', 'fulfilled', 'delivered']);
  });
  it('schema enforces one review per buyer per product', () => {
    const indexes = Review.schema.indexes();
    const unique = indexes.find(([fields, opts]) => fields.productId === 1 && fields.userId === 1 && opts.unique);
    assert.ok(unique, 'unique product+user index must exist');
  });
  it('rating must be a whole number 1-5', async () => {
    const bad = new Review({
      productId: '507f1f77bcf86cd799439011', userId: '507f1f77bcf86cd799439012',
      orderId: '507f1f77bcf86cd799439013', rating: 4.5,
    });
    await assert.rejects(() => bad.validate(), /whole number/);
    const bad2 = new Review({
      productId: '507f1f77bcf86cd799439011', userId: '507f1f77bcf86cd799439012',
      orderId: '507f1f77bcf86cd799439013', rating: 6,
    });
    await assert.rejects(() => bad2.validate());
  });
  it('dto exposes verified purchase flag', () => {
    const dto = toReviewDto({
      _id: 'a', productId: 'p', userId: 'u', orderId: 'o', rating: 5,
      title: 't', body: 'b', status: 'published', verifiedPurchase: true, helpfulCount: 2,
    });
    assert.equal(dto.verifiedPurchase, true);
    assert.equal(dto.rating, 5);
  });
});
