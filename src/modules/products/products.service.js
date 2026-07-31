import {
  createProduct as repoCreateProduct,
  findProductById,
  findProductBySlug,
  updateProduct as repoUpdateProduct,
  archiveProduct as repoArchiveProduct,
  searchProducts as repoSearchProducts,
  listProductsAdmin as repoListProductsAdmin,
  createCategory as repoCreateCategory,
  findCategoryById,
  findCategoryBySlug,
  listCategories as repoListCategories,
  updateCategory as repoUpdateCategory,
  archiveCategory as repoArchiveCategory,
  createBrand as repoCreateBrand,
  findBrandById,
  findBrandBySlug,
  listBrands as repoListBrands,
  updateBrand as repoUpdateBrand,
  archiveBrand as repoArchiveBrand,
} from './products.repository.js';
import { toProductDto, toCategoryDto, toBrandDto, PRODUCT_STATUS } from './products.types.js';
import { ApiError, NotFoundError } from '../../utils/ApiError.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

/**
 * products.service.js — orchestration logic for the Product Catalog
 * module. No HTTP concerns; products.controller.js is the only caller.
 */

async function assertSlugAvailable(slug, checkFn) {
  const existing = await checkFn(slug);
  if (existing) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      ERROR_CODES.SLUG_ALREADY_EXISTS,
      'This slug is already in use.',
    );
  }
}

async function assertCategoryExists(categoryId) {
  if (!categoryId) return;
  const category = await findCategoryById(categoryId);
  if (!category || !category.isActive) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR,
      'categoryId does not reference an existing, active category.',
    );
  }
}

async function assertBrandExists(brandId) {
  if (!brandId) return; // brand is optional on a product
  const brand = await findBrandById(brandId);
  if (!brand || !brand.isActive) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.VALIDATION_ERROR,
      'brandId does not reference an existing, active brand.',
    );
  }
}

// ============================================================
// Products
// ============================================================

export async function createProduct(data) {
  await assertSlugAvailable(data.slug, findProductBySlug);
  await assertCategoryExists(data.categoryId);
  await assertBrandExists(data.brandId);

  const product = await repoCreateProduct(data);
  return toProductDto(product);
}

/**
 * Public-facing lookup by slug. Deliberately re-checks status=active
 * here too, not just in searchProducts — a public caller must not be
 * able to view a draft/archived product by guessing or being sent its
 * slug directly (RAS ADR #8's principle applied at this access point
 * as well, not only at the list/search endpoint).
 */
export async function getPublicProductBySlug(slug) {
  const product = await findProductBySlug(slug);
  if (!product || product.status !== PRODUCT_STATUS.ACTIVE) {
    throw new NotFoundError('Product not found.', ERROR_CODES.PRODUCT_NOT_FOUND);
  }
  return toProductDto(product);
}

export async function getProductByIdAdmin(id) {
  const product = await findProductById(id);
  if (!product) {
    throw new NotFoundError('Product not found.', ERROR_CODES.PRODUCT_NOT_FOUND);
  }
  return toProductDto(product);
}

export async function updateProduct(id, updates) {
  if (updates.slug) {
    const existing = await findProductBySlug(updates.slug);
    if (existing && existing._id.toString() !== id) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        ERROR_CODES.SLUG_ALREADY_EXISTS,
        'This slug is already in use.',
      );
    }
  }
  if (updates.categoryId) await assertCategoryExists(updates.categoryId);
  if (updates.brandId) await assertBrandExists(updates.brandId);

  const product = await repoUpdateProduct(id, updates);
  if (!product) {
    throw new NotFoundError('Product not found.', ERROR_CODES.PRODUCT_NOT_FOUND);
  }
  return toProductDto(product);
}

export async function archiveProduct(id) {
  const product = await repoArchiveProduct(id);
  if (!product) {
    throw new NotFoundError('Product not found.', ERROR_CODES.PRODUCT_NOT_FOUND);
  }
  return toProductDto(product);
}

export async function searchProducts({ q, categoryId, limit, cursor }) {
  const { items, nextCursor } = await repoSearchProducts({ query: q, categoryId, limit, cursor });
  return { products: items.map(toProductDto), nextCursor };
}

export async function adminListProducts({ status, categoryId, limit, cursor }) {
  const { items, nextCursor } = await repoListProductsAdmin({ status, categoryId, limit, cursor });
  return { products: items.map(toProductDto), nextCursor };
}

// ============================================================
// Categories
// ============================================================

export async function createCategory(data) {
  await assertSlugAvailable(data.slug, findCategoryBySlug);
  if (data.parentCategoryId) {
    const parent = await findCategoryById(data.parentCategoryId);
    if (!parent) {
      throw new ApiError(
        HTTP_STATUS.BAD_REQUEST,
        ERROR_CODES.VALIDATION_ERROR,
        'parentCategoryId does not reference an existing category.',
      );
    }
  }
  const category = await repoCreateCategory(data);
  return toCategoryDto(category);
}

export async function listCategories() {
  const categories = await repoListCategories();
  return categories.map(toCategoryDto);
}

export async function updateCategory(id, updates) {
  const category = await repoUpdateCategory(id, updates);
  if (!category) throw new NotFoundError('Category not found.');
  return toCategoryDto(category);
}

export async function archiveCategory(id) {
  const category = await repoArchiveCategory(id);
  if (!category) throw new NotFoundError('Category not found.');
  return toCategoryDto(category);
}

// ============================================================
// Brands
// ============================================================

export async function createBrand(data) {
  await assertSlugAvailable(data.slug, findBrandBySlug);
  const brand = await repoCreateBrand(data);
  return toBrandDto(brand);
}

export async function listBrands() {
  const brands = await repoListBrands();
  return brands.map(toBrandDto);
}

export async function updateBrand(id, updates) {
  const brand = await repoUpdateBrand(id, updates);
  if (!brand) throw new NotFoundError('Brand not found.');
  return toBrandDto(brand);
}

export async function archiveBrand(id) {
  const brand = await repoArchiveBrand(id);
  if (!brand) throw new NotFoundError('Brand not found.');
  return toBrandDto(brand);
}

export default {
  createProduct,
  getPublicProductBySlug,
  getProductByIdAdmin,
  updateProduct,
  archiveProduct,
  searchProducts,
  adminListProducts,
  createCategory,
  listCategories,
  updateCategory,
  archiveCategory,
  createBrand,
  listBrands,
  updateBrand,
  archiveBrand,
};
