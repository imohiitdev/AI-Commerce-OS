import mongoose from 'mongoose';

/**
 * brand.model.js
 *
 * NOT an original DDD collection — a flagged extension decided in
 * products.types.js. Deliberately mirrors category.model.js's structure
 * (unique slug, soft delete, timestamps) since both are small,
 * frequently-reused reference collections with the same access pattern:
 * looked up by ID from Product, occasionally browsed/managed directly
 * by an admin. No self-referencing tree here (brands aren't
 * hierarchical), which is the one structural difference from Category.
 */

const brandSchema = new mongoose.Schema(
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
    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  },
);

// unique: true on slug already creates the necessary index — no
// additional explicit index needed for this simpler, non-hierarchical
// collection.

export const Brand = mongoose.model('Brand', brandSchema);

export default Brand;
