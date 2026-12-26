/**
 * products.types.js
 *
 * Foundational data shapes for the Product Catalog module. Zero
 * dependencies — every other file in this module builds on this one.
 *
 * TWO DELIBERATE EXTENSIONS BEYOND THE ORIGINAL DDD, flagged here rather
 * than silently invented:
 *
 * 1. BRANDS: not one of the DDD's original 20 collections. Modeled as
 *    its own small collection in the next file, mirroring Categories —
 *    reused across many products, so referenced by ID rather than
 *    duplicated as a free-text string on every product.
 *
 * 2. VARIANTS: also not an original DDD collection. Modeled as EMBEDDED
 *    sub-documents within Product, not a separate collection — this
 *    follows the DDD's own embedding rule (Section 6) precisely:
 *    variants are bounded in count, always read together with their
 *    parent product, and share its write frequency. A separate
 *    collection would violate the DDD's stated reasoning for when to
 *    reference instead of embed, not follow it.
 */

/**
 * Product lifecycle states (DDD Section 4.4 / 8's Product lifecycle:
 * draft -> active -> archived).
 */
export const PRODUCT_STATUS = Object.freeze({
  DRAFT: 'draft',
  ACTIVE: 'active',
  ARCHIVED: 'archived',
});

/**
 * Coarse, customer-facing stock signal — never an exact quantity.
 * Inventory quantities are explicitly out of scope this sprint (Sprint
 * 5); this enum exists now so the Product schema's public shape doesn't
 * need to change shape later when Inventory arrives, per RAS ADR #9
 * ("stock shown to customers as a derived state, not raw quantity").
 */
export const STOCK_DISPLAY_STATUS = Object.freeze({
  IN_STOCK: 'in_stock',
  LOW_STOCK: 'low_stock',
  OUT_OF_STOCK: 'out_of_stock',
  UNKNOWN: 'unknown', // used this sprint, before Inventory exists to report a real signal
});

/**
 * @typedef {Object} ProductImageDto
 * @property {string} url
 * @property {string} [publicId] - Cloudinary public_id, for future replace/delete (no upload pipeline yet — URL-based this sprint, same scope note as Users module's avatar handling)
 * @property {string} [altText]
 * @property {boolean} isPrimary
 * @property {number} order
 */

/**
 * @typedef {Object} ProductVariantDto
 * @property {string} id
 * @property {string} sku
 * @property {Object<string,string>} attributes - e.g. { size: 'M', color: 'Blue' }
 * @property {number} [priceOverride] - integer minor units; falls back to the product's basePrice if unset
 * @property {boolean} isDefault
 */

/**
 * @typedef {Object} CategoryDto
 * @property {string} id
 * @property {string} name
 * @property {string} slug
 * @property {string|null} parentCategoryId
 */

/**
 * @typedef {Object} BrandDto
 * @property {string} id
 * @property {string} name
 * @property {string} slug
 */

/**
 * @typedef {Object} ProductDto
 * @property {string} id
 * @property {string} name
 * @property {string} slug
 * @property {string} description
 * @property {string} categoryId
 * @property {string|null} brandId
 * @property {number} basePrice - integer minor units (DDD ADR #14)
 * @property {string} currency
 * @property {string} status - one of PRODUCT_STATUS
 * @property {ProductImageDto[]} images
 * @property {ProductVariantDto[]} variants
 * @property {string[]} searchKeywords - search metadata (Sprint 4 scope item)
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/**
 * Converts a raw Product document into its public DTO shape. Doesn't
 * hide anything for security reasons the way user DTOs do (products
 * aren't sensitive data) — this exists for shape consistency and to
 * strip Mongoose-internal fields (__v, etc.), matching the DTO-mapper
 * pattern established across every prior module.
 *
 * @param {import('mongoose').Document} productDoc
 * @returns {ProductDto}
 */
export function toProductDto(productDoc) {
  return {
    id: productDoc._id.toString(),
    name: productDoc.name,
    slug: productDoc.slug,
    description: productDoc.description,
    categoryId: productDoc.categoryId ? productDoc.categoryId.toString() : null,
    brandId: productDoc.brandId ? productDoc.brandId.toString() : null,
    basePrice: productDoc.basePrice,
    currency: productDoc.currency,
    status: productDoc.status,
    images: (productDoc.images || []).map((img) => ({
      url: img.url,
      publicId: img.publicId,
      altText: img.altText,
      isPrimary: img.isPrimary,
      order: img.order,
    })),
    variants: (productDoc.variants || []).map((v) => ({
      id: v._id.toString(),
      sku: v.sku,
      attributes: v.attributes instanceof Map ? Object.fromEntries(v.attributes) : v.attributes,
      priceOverride: v.priceOverride,
      isDefault: v.isDefault,
    })),
    searchKeywords: productDoc.searchKeywords || [],
    ratingAverage: productDoc.ratingAverage ?? 0,
    ratingCount: productDoc.ratingCount ?? 0,
    createdAt: productDoc.createdAt ? productDoc.createdAt.toISOString() : undefined,
    updatedAt: productDoc.updatedAt ? productDoc.updatedAt.toISOString() : undefined,
  };
}

/**
 * @param {import('mongoose').Document} categoryDoc
 * @returns {CategoryDto}
 */
export function toCategoryDto(categoryDoc) {
  return {
    id: categoryDoc._id.toString(),
    name: categoryDoc.name,
    slug: categoryDoc.slug,
    parentCategoryId: categoryDoc.parentCategoryId ? categoryDoc.parentCategoryId.toString() : null,
  };
}

/**
 * @param {import('mongoose').Document} brandDoc
 * @returns {BrandDto}
 */
export function toBrandDto(brandDoc) {
  return {
    id: brandDoc._id.toString(),
    name: brandDoc.name,
    slug: brandDoc.slug,
  };
}

export default {
  PRODUCT_STATUS,
  STOCK_DISPLAY_STATUS,
  toProductDto,
  toCategoryDto,
  toBrandDto,
};
