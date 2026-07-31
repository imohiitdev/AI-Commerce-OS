import { Product } from './product.model.js';
import { Category } from './category.model.js';
import { Brand } from './brand.model.js';
import { PRODUCT_STATUS } from './products.types.js';

/**
 * products.repository.js
 *
 * The only file permitted to query Product, Category, and Brand
 * directly — called exclusively by products.service.js, matching the
 * layered pattern established in every prior module (BEB Section 1).
 *
 * Uses cursor-based pagination (createdAt + _id compound cursor) per
 * DDD Section 12 — not skip/offset. This deliberately does NOT match
 * Sprint 3's users.repository.js (which used page/limit for admin user
 * listing, a real deviation from the same documented standard) — noted
 * here rather than silently repeated.
 */

function encodeCursor(doc) {
  return Buffer.from(JSON.stringify({ createdAt: doc.createdAt, id: doc._id.toString() })).toString(
    'base64',
  );
}

function decodeCursorFilter(cursor) {
  if (!cursor) return {};
  let decoded;
  try {
    decoded = JSON.parse(Buffer.from(cursor, 'base64').toString('utf-8'));
  } catch {
    // A malformed/tampered cursor is treated as "no cursor" (first page)
    // rather than throwing — pagination should degrade gracefully, not
    // error out on a bad client-supplied opaque value.
    return {};
  }
  return {
    $or: [
      { createdAt: { $lt: new Date(decoded.createdAt) } },
      { createdAt: new Date(decoded.createdAt), _id: { $lt: decoded.id } },
    ],
  };
}

async function paginate(filter, { limit = 20, cursor } = {}) {
  const fullFilter = { ...filter, ...decodeCursorFilter(cursor) };
  const results = await Product.find(fullFilter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1); // fetch one extra to detect whether a next page exists

  const hasMore = results.length > limit;
  const page = results.slice(0, limit);

  return {
    items: page,
    nextCursor: hasMore ? encodeCursor(page[page.length - 1]) : null,
  };
}

// ============================================================
// Products
// ============================================================

export async function createProduct(data) {
  return Product.create(data);
}

export async function findProductById(id) {
  return Product.findById(id);
}

export async function findProductBySlug(slug) {
  return Product.findOne({ slug: slug.toLowerCase() });
}

export async function updateProduct(id, updates) {
  return Product.findByIdAndUpdate(id, updates, { new: true, runValidators: true });
}

export async function archiveProduct(id) {
  return Product.findByIdAndUpdate(id, { status: PRODUCT_STATUS.ARCHIVED }, { new: true });
}

/**
 * Public-facing catalog browse/search. ALWAYS forces status=active,
 * regardless of any caller-supplied status — per RAS ADR #8, a public
 * caller must never be able to list draft/archived products by
 * manipulating query params.
 */
export async function searchProducts({ query, categoryId, limit, cursor } = {}) {
  const filter = { status: PRODUCT_STATUS.ACTIVE };
  if (categoryId) filter.categoryId = categoryId;
  if (query) filter.$text = { $search: query };
  return paginate(filter, { limit, cursor });
}

/**
 * Admin listing — sees every status (draft/active/archived), optionally
 * filtered.
 */
export async function listProductsAdmin({ status, categoryId, limit, cursor } = {}) {
  const filter = {};
  if (status) filter.status = status;
  if (categoryId) filter.categoryId = categoryId;
  return paginate(filter, { limit, cursor });
}

// ============================================================
// Categories
// ============================================================

export async function createCategory(data) {
  return Category.create(data);
}

export async function findCategoryById(id) {
  return Category.findById(id);
}

export async function findCategoryBySlug(slug) {
  return Category.findOne({ slug: slug.toLowerCase() });
}

export async function listCategories() {
  return Category.find({ isActive: true }).sort({ name: 1 });
}

export async function updateCategory(id, updates) {
  return Category.findByIdAndUpdate(id, updates, { new: true, runValidators: true });
}

export async function archiveCategory(id) {
  return Category.findByIdAndUpdate(id, { isActive: false }, { new: true });
}

// ============================================================
// Brands
// ============================================================

export async function createBrand(data) {
  return Brand.create(data);
}

export async function findBrandById(id) {
  return Brand.findById(id);
}

export async function findBrandBySlug(slug) {
  return Brand.findOne({ slug: slug.toLowerCase() });
}

export async function listBrands() {
  return Brand.find({ isActive: true }).sort({ name: 1 });
}

export async function updateBrand(id, updates) {
  return Brand.findByIdAndUpdate(id, updates, { new: true, runValidators: true });
}

export async function archiveBrand(id) {
  return Brand.findByIdAndUpdate(id, { isActive: false }, { new: true });
}

export default {
  createProduct,
  findProductById,
  findProductBySlug,
  updateProduct,
  archiveProduct,
  searchProducts,
  listProductsAdmin,
  createCategory,
  findCategoryById,
  findCategoryBySlug,
  listCategories,
  updateCategory,
  archiveCategory,
  createBrand,
  findBrandById,
  findBrandBySlug,
  listBrands,
  updateBrand,
  archiveBrand,
};
