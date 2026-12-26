import mongoose from 'mongoose';
import { PRODUCT_STATUS } from './products.types.js';

/**
 * product.model.js
 *
 * The central Product Catalog entity (DDD Section 4.4). Embeds Images
 * (Section 4.6) and Variants (this sprint's flagged extension — see
 * products.types.js for the full reasoning on why variants are embedded
 * rather than a separate collection).
 *
 * Deliberately does NOT include stock quantity fields — Inventory is
 * explicitly out of scope this sprint (Sprint 5). Stock-related display
 * will use STOCK_DISPLAY_STATUS (products.types.js) once Inventory
 * exists to feed it.
 */

const productImageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    publicId: { type: String, default: null }, // Cloudinary public_id — URL-based this sprint, no upload pipeline yet
    altText: { type: String, trim: true, default: '' },
    isPrimary: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
  },
  { _id: false },
);

const productVariantSchema = new mongoose.Schema(
  {
    sku: {
      type: String,
      required: true,
      trim: true,
      // NOTE: global SKU uniqueness across the whole catalog is
      // deliberately NOT enforced here — that constraint more naturally
      // belongs to the Inventory model (DDD Section 4.7, "unique index
      // on sku"), which is out of scope this sprint. Flagged rather
      // than silently enforced or silently skipped.
    },
    attributes: {
      type: Map,
      of: String,
      default: () => new Map(),
    },
    priceOverride: {
      type: Number,
      default: null,
      validate: {
        validator: (v) => v === null || Number.isInteger(v),
        message: 'priceOverride must be an integer (minor units), not a decimal.',
      },
    },
    isDefault: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: false },
);

const productSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      trim: true,
      default: '',
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    brandId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Brand',
      default: null,
    },
    basePrice: {
      type: Number,
      required: true,
      validate: {
        validator: (v) => Number.isInteger(v) && v >= 0,
        message: 'basePrice must be a non-negative integer (minor units), not a decimal.',
      },
    },
    currency: {
      type: String,
      required: true,
      default: 'USD',
      uppercase: true,
      trim: true,
      minlength: 3,
      maxlength: 3,
    },
    status: {
      type: String,
      enum: Object.values(PRODUCT_STATUS),
      default: PRODUCT_STATUS.DRAFT,
    },
    images: {
      type: [productImageSchema],
      default: [],
    },
    variants: {
      type: [productVariantSchema],
      default: [],
    },
    variantAttributes: {
      type: [String],
      default: [],
    },
    searchKeywords: {
      type: [String],
      default: [],
    },
    // Sprint 11: denormalised review aggregate, maintained by
    // review.repository.syncProductRating on every review mutation.
    ratingAverage: { type: Number, default: 0, min: 0, max: 5 },
    ratingCount: { type: Number, default: 0, min: 0 },
  },
  {
    timestamps: true,
  },
);

// unique: true on slug already creates that index. Additional indexes,
// each tied to a stated real query pattern (DDD Section 7 principle —
// no speculative indexing):
productSchema.index({ categoryId: 1, status: 1 }); // category browse pages, filtered to active products
productSchema.index({ name: 'text', description: 'text', searchKeywords: 'text' }); // catalog search

export const Product = mongoose.model('Product', productSchema);

export default Product;
