import { Product } from '../products/product.model.js';
import { PRODUCT_STATUS } from '../products/products.types.js';

/** Read-only catalog access for AI features. Never writes. */
export async function findProductById(id) {
  return Product.findById(id);
}

export async function listActiveProductsForRecommendations(excludeId, limit = 200) {
  return Product.find({ status: PRODUCT_STATUS.ACTIVE, _id: { $ne: excludeId } })
    .select('name slug categoryId searchKeywords ratingAverage ratingCount basePrice currency')
    .limit(limit)
    .lean();
}

export default { findProductById, listActiveProductsForRecommendations };
