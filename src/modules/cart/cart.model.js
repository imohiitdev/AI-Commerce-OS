import mongoose from 'mongoose';

/**
 * cart.model.js
 *
 * One document per user (DDD Section 4.8 — unique userId). Items are
 * embedded sub-documents (Section 4.9) since a cart's items are bounded,
 * always read/written together with their parent, and share its write
 * frequency — the same embedding reasoning already used throughout this
 * project (Product Images/Variants in Sprint 4).
 *
 * `unitPriceAtAdd` is stored PURELY as an informational snapshot per
 * cart.types.js's design decision — nothing in this schema computes or
 * stores a total; that happens fresh at read time in the upcoming
 * Cart Calculation Service.
 *
 * TTL index: a cart with no activity for 30 days is automatically
 * cleaned up by MongoDB itself (DDD ADR #13) — independent of whether
 * an "abandoned cart" automation workflow exists yet (Sprint 12).
 */

const cartItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
    },
    variantId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    quantity: {
      type: Number,
      required: true,
      min: 1,
      validate: {
        validator: Number.isInteger,
        message: 'quantity must be a whole number.',
      },
    },
    unitPriceAtAdd: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'unitPriceAtAdd must be a whole number (minor units).',
      },
    },
    addedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: true },
);

const cartSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
    },
    items: {
      type: [cartItemSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  },
);

// unique: true on userId above already creates that index — no
// duplicate explicit call (Sprint 2's user.model.js lesson applied).
// TTL on updatedAt: any cart modification resets the 30-day countdown,
// matching "expire N days after last activity," a standard TTL pattern.
cartSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 30 });

export const Cart = mongoose.model('Cart', cartSchema);

export default Cart;
