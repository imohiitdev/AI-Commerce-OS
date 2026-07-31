import * as productsService from './products.service.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

// ============================================================
// Products — public
// ============================================================

export const searchProducts = asyncHandler(async (req, res) => {
  const { products, nextCursor } = await productsService.searchProducts({
    q: req.query.q,
    categoryId: req.query.categoryId,
    limit: req.query.limit,
    cursor: req.query.cursor,
  });
  sendSuccess(res, HTTP_STATUS.OK, products, {
    pagination: { limit: req.query.limit || 20, nextCursor },
  });
});

export const getPublicProduct = asyncHandler(async (req, res) => {
  const product = await productsService.getPublicProductBySlug(req.params.slug);
  sendSuccess(res, HTTP_STATUS.OK, product);
});

// ============================================================
// Products — admin
// ============================================================

export const createProduct = asyncHandler(async (req, res) => {
  const product = await productsService.createProduct(req.body);
  sendSuccess(res, HTTP_STATUS.CREATED, product);
});

export const getProductByIdAdmin = asyncHandler(async (req, res) => {
  const product = await productsService.getProductByIdAdmin(req.params.id);
  sendSuccess(res, HTTP_STATUS.OK, product);
});

export const updateProduct = asyncHandler(async (req, res) => {
  const product = await productsService.updateProduct(req.params.id, req.body);
  sendSuccess(res, HTTP_STATUS.OK, product);
});

export const archiveProduct = asyncHandler(async (req, res) => {
  const product = await productsService.archiveProduct(req.params.id);
  sendSuccess(res, HTTP_STATUS.OK, product);
});

export const adminListProducts = asyncHandler(async (req, res) => {
  const { products, nextCursor } = await productsService.adminListProducts({
    status: req.query.status,
    categoryId: req.query.categoryId,
    limit: req.query.limit,
    cursor: req.query.cursor,
  });
  sendSuccess(res, HTTP_STATUS.OK, products, {
    pagination: { limit: req.query.limit || 20, nextCursor },
  });
});

// ============================================================
// Categories
// ============================================================

export const listCategories = asyncHandler(async (req, res) => {
  const categories = await productsService.listCategories();
  sendSuccess(res, HTTP_STATUS.OK, categories);
});

export const createCategory = asyncHandler(async (req, res) => {
  const category = await productsService.createCategory(req.body);
  sendSuccess(res, HTTP_STATUS.CREATED, category);
});

export const updateCategory = asyncHandler(async (req, res) => {
  const category = await productsService.updateCategory(req.params.id, req.body);
  sendSuccess(res, HTTP_STATUS.OK, category);
});

export const archiveCategory = asyncHandler(async (req, res) => {
  const category = await productsService.archiveCategory(req.params.id);
  sendSuccess(res, HTTP_STATUS.OK, category);
});

// ============================================================
// Brands
// ============================================================

export const listBrands = asyncHandler(async (req, res) => {
  const brands = await productsService.listBrands();
  sendSuccess(res, HTTP_STATUS.OK, brands);
});

export const createBrand = asyncHandler(async (req, res) => {
  const brand = await productsService.createBrand(req.body);
  sendSuccess(res, HTTP_STATUS.CREATED, brand);
});

export const updateBrand = asyncHandler(async (req, res) => {
  const brand = await productsService.updateBrand(req.params.id, req.body);
  sendSuccess(res, HTTP_STATUS.OK, brand);
});

export const archiveBrand = asyncHandler(async (req, res) => {
  const brand = await productsService.archiveBrand(req.params.id);
  sendSuccess(res, HTTP_STATUS.OK, brand);
});

export default {
  searchProducts,
  getPublicProduct,
  createProduct,
  getProductByIdAdmin,
  updateProduct,
  archiveProduct,
  adminListProducts,
  listCategories,
  createCategory,
  updateCategory,
  archiveCategory,
  listBrands,
  createBrand,
  updateBrand,
  archiveBrand,
};
