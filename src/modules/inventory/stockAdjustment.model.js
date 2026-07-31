import mongoose from 'mongoose';
import { STOCK_ADJUSTMENT_REASON } from './inventory.types.js';

/**
 * stockAdjustment.model.js
 *
 * The audit trail this sprint's architecture rule requires: every stock
 * change creates one of these. Deliberately APPEND-ONLY — `updatedAt` is
 * disabled entirely (not just unused), so the schema itself makes no
 * claim that this record could legitimately change after creation,
 * matching the same philosophy the DDD always intended for audit-style
 * data (Section 4.20's Audit Logs).
 *
 * `actorUserId` is a soft Mongoose `ref` to 'User' (Auth module) — the
 * same pattern already used by session.model.js and userProfile.model.js.
 * This involves no import of any Auth file and creates no module-
 * boundary violation; it's purely a string model-name reference Mongoose
 * resolves only if `.populate('actorUserId')` is ever called.
 */

const stockAdjustmentSchema = new mongoose.Schema(
  {
    inventoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Inventory',
      required: true,
    },
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Product',
      required: true,
      // Denormalized from Inventory rather than requiring a join on
      // every query — productId rarely if ever changes for a given
      // inventory record, and "all adjustments for this product" is a
      // real, expected admin query pattern worth optimizing for directly.
    },
    reason: {
      type: String,
      enum: Object.values(STOCK_ADJUSTMENT_REASON),
      required: true,
    },
    quantityDelta: {
      type: Number,
      required: true,
      validate: {
        validator: Number.isInteger,
        message: 'quantityDelta must be a whole number.',
      },
    },
    quantityBefore: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'quantityBefore must be a whole number.',
      },
    },
    quantityAfter: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'quantityAfter must be a whole number.',
      },
    },
    actorUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

stockAdjustmentSchema.index({ inventoryId: 1, createdAt: -1 });
stockAdjustmentSchema.index({ productId: 1, createdAt: -1 });

export const StockAdjustment = mongoose.model('StockAdjustment', stockAdjustmentSchema);

export default StockAdjustment;
