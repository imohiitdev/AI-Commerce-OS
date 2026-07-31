/**
 * cart.types.js
 *
 * Foundational data shapes for the Shopping Cart module. Zero
 * dependencies — every other Cart file builds on this one.
 *
 * KEY DESIGN DECISION, flagged before any model exists: a cart's
 * subtotal, each line's unitPrice, and each line's lineTotal are NEVER
 * stored — they are always computed fresh from the product's CURRENT
 * price at read time. `unitPriceAtAdd` is stored purely as an
 * informational snapshot (DDD Section 4.9 / SAD Section 6.3 — "always
 * re-validated at checkout") and must never feed into any total shown
 * to the customer. This is the exact same "derive, don't store"
 * principle already used for Inventory's availableQuantity in Sprint 5
 * — applied here for the same reason: a stored total would silently go
 * stale the moment a product's price changes while sitting in someone's
 * cart, which is precisely the class of bug real commerce systems are
 * built to avoid.
 */

export const CART_LIMITS = Object.freeze({
  MAX_QUANTITY_PER_ITEM: 99, // a sanity cap, not a DDD requirement — flagged as a new business rule
  MAX_DISTINCT_ITEMS: 100,
});

/**
 * @typedef {Object} CartItemInput
 * @property {string} productId
 * @property {string} [variantId] - references a specific embedded variant on the Product (Sprint 4)
 * @property {number} quantity
 */

/**
 * @typedef {Object} CartItemDto
 * @property {string} productId
 * @property {string|null} variantId
 * @property {string} productName - denormalized for display, refreshed at read time (never stored stale)
 * @property {number} quantity
 * @property {number} unitPrice - LIVE current price; NEVER the stored snapshot
 * @property {number} unitPriceAtAdd - informational only; never used in any total
 * @property {number} lineTotal - unitPrice * quantity, computed fresh every read
 * @property {string} stockDisplayStatus - from Inventory (Sprint 5), so the UI can reflect real availability
 * @property {string} addedAt
 */

/**
 * @typedef {Object} CartDto
 * @property {string} id
 * @property {string} userId
 * @property {CartItemDto[]} items
 * @property {number} subtotal - sum of all lineTotals; computed fresh, never stored
 * @property {number} itemCount - sum of quantities across all items
 * @property {string} currency
 * @property {string} updatedAt
 */

/**
 * Builds the embedded cart-item sub-document shape for persistence.
 * Deliberately stores ONLY quantity, references, and the informational
 * price snapshot — never a computed total.
 *
 * @param {{ productId: string, variantId?: string|null, quantity: number, unitPriceAtAdd: number }} params
 */
export function toCartItemEmbeddedShape({ productId, variantId = null, quantity, unitPriceAtAdd }) {
  return {
    productId,
    variantId,
    quantity,
    unitPriceAtAdd,
    addedAt: new Date(),
  };
}

export default {
  CART_LIMITS,
  toCartItemEmbeddedShape,
};
