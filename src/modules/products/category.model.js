import mongoose from 'mongoose';

/**
 * category.model.js
 *
 * Self-referencing category tree, per DDD Section 4.5. Arbitrary depth
 * supported via parentCategoryId pointing back into this same
 * collection — no hardcoded hierarchy limit.
 *
 * Soft delete only (isActive flag), never hard delete — per DDD Section
 * 4.5's stated cascade behavior: "reassign or block deletion if products
 * still reference it." Hard-deleting a category referenced by existing
 * products would orphan their categoryId.
 */

const categorySchema = new mongoose.Schema(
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
    parentCategoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      default: null,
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

// unique: true on slug above already creates that index — not repeating
// it explicitly here (the exact duplicate-index mistake caught and
// fixed on user.model.js in Sprint 2). Only the additional index below
// is new.
categorySchema.index({ parentCategoryId: 1 });

export const Category = mongoose.model('Category', categorySchema);

export default Category;
