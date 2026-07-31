import mongoose from 'mongoose';
import { DEFAULT_WAREHOUSE_ID } from './inventory.types.js';

/**
 * inventory.model.js
 *
 * One record per stockable unit (DDD Section 4.7). `productId` always
 * points at a Product (Sprint 4); `variantId`, when present, points at
 * one specific embedded variant sub-document's _id within that
 * product's `variants` array (not a separate collection — variants
 * remain embedded in Product per Sprint 4's design). `variantId: null`
 * means this record tracks the base product itself (no variants).
 *
 * `sku` carries the GLOBAL uniqueness constraint that product.model.js
 * explicitly deferred to this model when it was built in Sprint 4.
 *
 * Reservation/decrement logic (the actual atomic, race-condition-safe
 * updates) lives in inventory.service.js, not here — this file is only
 * the data shape.
 */

const inventorySchema = new mongoose.Schema(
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
    sku: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    warehouseId: {
      type: String,
      default: DEFAULT_WAREHOUSE_ID,
      trim: true,
    },
    stockQuantity: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'stockQuantity must be a whole number.',
      },
    },
    reservedQuantity: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'reservedQuantity must be a whole number.',
      },
      // Deliberately NOT validated against stockQuantity here — see the
      // file-level note: that constraint is enforced atomically by
      // inventory.service.js at the moment of reservation, not by the
      // schema, which must tolerate the state existing (e.g., during a
      // manual correction) even though normal flows will never create it.
    },
    lowStockThreshold: {
      type: Number,
      required: true,
      default: 5,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'lowStockThreshold must be a whole number.',
      },
    },
  },
  {
    timestamps: true,
  },
);

// unique: true on sku above already creates that index — the exact
// duplicate-index mistake from Sprint 2 (user.model.js) is not being
// repeated here.
inventorySchema.index({ productId: 1 }); // fetch all inventory records for a product across its variants
inventorySchema.index({ stockQuantity: 1 }); // low-stock queries (DDD Section 7)

export const Inventory = mongoose.model('Inventory', inventorySchema);

export default Inventory;
