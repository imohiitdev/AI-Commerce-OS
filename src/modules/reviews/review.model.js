import mongoose from 'mongoose';
import { REVIEW_STATUS } from './review.types.js';

/**
 * review.model.js — one review per buyer per product (unique index),
 * always tied to the order that proves the purchase.
 */
const reviewSchema = new mongoose.Schema(
  {
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
    rating: {
      type: Number, required: true, min: 1, max: 5,
      validate: { validator: Number.isInteger, message: 'rating must be a whole number 1-5.' },
    },
    title: { type: String, trim: true, maxlength: 120, default: '' },
    body: { type: String, trim: true, maxlength: 2000, default: '' },
    status: { type: String, enum: Object.values(REVIEW_STATUS), default: REVIEW_STATUS.PUBLISHED },
    verifiedPurchase: { type: Boolean, default: true },
    helpfulCount: { type: Number, default: 0, min: 0 },
    helpfulBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true },
);

reviewSchema.index({ productId: 1, userId: 1 }, { unique: true });
reviewSchema.index({ productId: 1, status: 1, createdAt: -1 });

export const Review = mongoose.model('Review', reviewSchema);
export default Review;
