import * as aiService from './ai.service.js';
import { listActiveProductsForRecommendations, findProductById } from './ai.repository.js';
import { listPublishedReviewsForProduct } from '../reviews/review.repository.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { NotFoundError } from '../../utils/ApiError.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

export const getStatus = asyncHandler(async (req, res) => {
  sendSuccess(res, HTTP_STATUS.OK, aiService.getAiStatus());
});

export const productDescription = asyncHandler(async (req, res) => {
  const result = await aiService.generateProductDescription(req.body);
  sendSuccess(res, HTTP_STATUS.OK, result);
});

export const supportReply = asyncHandler(async (req, res) => {
  const result = await aiService.draftSupportReply(req.body);
  sendSuccess(res, HTTP_STATUS.OK, result);
});

export const reviewSummary = asyncHandler(async (req, res) => {
  const product = await findProductById(req.params.productId);
  if (!product) throw new NotFoundError('Product not found.', ERROR_CODES.PRODUCT_NOT_FOUND);
  const reviews = await listPublishedReviewsForProduct(product._id, 50);
  const result = await aiService.summarizeReviews({ productName: product.name, reviews });
  sendSuccess(res, HTTP_STATUS.OK, { productId: product._id.toString(), reviewCount: reviews.length, ...result });
});

export const recommendations = asyncHandler(async (req, res) => {
  const seed = await findProductById(req.params.productId);
  if (!seed) throw new NotFoundError('Product not found.', ERROR_CODES.PRODUCT_NOT_FOUND);
  const candidates = await listActiveProductsForRecommendations(seed._id);
  const ranked = aiService.scoreRecommendations(
    { id: seed._id, categoryId: seed.categoryId, searchKeywords: seed.searchKeywords },
    candidates.map((p) => ({
      id: p._id.toString(), name: p.name, slug: p.slug, categoryId: p.categoryId?.toString(),
      searchKeywords: p.searchKeywords, ratingAverage: p.ratingAverage, ratingCount: p.ratingCount,
      basePrice: p.basePrice, currency: p.currency,
    })),
    Math.min(Number(req.query.limit) || 5, 20),
  );
  sendSuccess(res, HTTP_STATUS.OK, ranked);
});



const handler = (fn) => asyncHandler(async (req, res) => sendSuccess(res, HTTP_STATUS.OK, await fn(req.body)));
export const seoContent = handler(aiService.generateSeoContent);
export const productTags = handler(aiService.generateProductTags);
export const categorySuggestion = handler(aiService.suggestCategory);
export const translation = handler(aiService.translateText);
export const moderation = handler(aiService.moderateContent);
export const chat = handler(aiService.chat);
export const usage = asyncHandler(async (req, res) => sendSuccess(res, HTTP_STATUS.OK, aiService.usageSummary()));
export const prompts = asyncHandler(async (req, res) => sendSuccess(res, HTTP_STATUS.OK, aiService.listPrompts()));
export default { getStatus, productDescription, supportReply, reviewSummary, recommendations, seoContent, productTags, categorySuggestion, translation, moderation, chat, usage, prompts };
