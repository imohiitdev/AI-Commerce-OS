import { getProductByIdAdmin } from '../products/products.service.js';
import { getInventoryForProduct } from '../inventory/inventory.service.js';

/**
 * cart.calculation.service.js
 *
 * THE single, centralized place all cart price/total math happens, per
 * this sprint's explicit architecture rule. cart.service.js calls INTO
 * this file — never the reverse — and no other Cart file computes a
 * price or total itself.
 *
 * Depends on Products (Sprint 4) and Inventory (Sprint 5) via their
 * SERVICE layers only (service-to-service), never their repositories.
 *
 * DEPENDENCY GAP CLOSED WITHOUT MODIFYING A COMPLETED MODULE: Inventory
 * has no function to look up one record by (productId, variantId)
 * directly, only `getInventoryForProduct(productId)` (all variants at
 * once). Rather than modify Inventory, this file fetches that full
 * array and filters it locally for the matching variantId — a
 * read-only cross-module SERVICE call, not a repository reach-in.
 */

function findMatchingInventory(inventoryRecords, variantId) {
  return inventoryRecords.find((inv) => (inv.variantId || null) === (variantId || null)) || null;
}

/**
 * Resolves the CURRENT unit price for a cart line — the one function
 * that ever produces a "price" number anywhere in this module. Uses a
 * variant's priceOverride if present; otherwise falls back to the
 * product's basePrice.
 */
function resolveUnitPrice(product, variantId) {
  if (variantId) {
    const variant = product.variants.find((v) => v.id === variantId);
    if (variant && variant.priceOverride !== null && variant.priceOverride !== undefined) {
      return variant.priceOverride;
    }
  }
  return product.basePrice;
}

/**
 * Enriches one raw embedded cart item into a full CartItemDto, fetching
 * the product's CURRENT data and current inventory status live.
 * `getProductByIdAdmin` throws NotFoundError itself if the product no
 * longer exists at all — that propagates as-is, a legitimate hard
 * failure. A product that still exists but is no longer active is NOT
 * an error here — it's represented via stockDisplayStatus, so a
 * customer can see and remove a now-unavailable item rather than their
 * whole cart view breaking.
 */
export async function enrichCartItem(rawItem) {
  const product = await getProductByIdAdmin(rawItem.productId.toString());

  const variantId = rawItem.variantId ? rawItem.variantId.toString() : null;
  const unitPrice = resolveUnitPrice(product, variantId);

  const inventoryRecords = await getInventoryForProduct(rawItem.productId.toString());
  const matchingInventory = findMatchingInventory(inventoryRecords, variantId);

  return {
    productId: rawItem.productId.toString(),
    variantId,
    productName: product.name,
    quantity: rawItem.quantity,
    unitPrice,
    unitPriceAtAdd: rawItem.unitPriceAtAdd,
    lineTotal: unitPrice * rawItem.quantity,
    stockDisplayStatus: matchingInventory ? matchingInventory.stockDisplayStatus : 'unknown',
    addedAt: rawItem.addedAt.toISOString(),
  };
}

/**
 * Enriches every item in a cart and computes the subtotal — the ONE
 * place a cart's total is ever calculated.
 */
export async function calculateCartTotals(cartDoc) {
  const enrichedItems = await Promise.all(cartDoc.items.map((item) => enrichCartItem(item)));

  const subtotal = enrichedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const itemCount = enrichedItems.reduce((sum, item) => sum + item.quantity, 0);

  return {
    id: cartDoc._id.toString(),
    userId: cartDoc.userId.toString(),
    items: enrichedItems,
    subtotal,
    itemCount,
    currency: 'USD',
    updatedAt: cartDoc.updatedAt ? cartDoc.updatedAt.toISOString() : undefined,
  };
}

/**
 * Resolves the current unit price for a product/variant in isolation —
 * used by cart.service.js when adding a new item, to compute the
 * unitPriceAtAdd snapshot at the moment of adding.
 */
export async function getCurrentUnitPrice(productId, variantId = null) {
  const product = await getProductByIdAdmin(productId);
  return resolveUnitPrice(product, variantId);
}

export default {
  enrichCartItem,
  calculateCartTotals,
  getCurrentUnitPrice,
};
