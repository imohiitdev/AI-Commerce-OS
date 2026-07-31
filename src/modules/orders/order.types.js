/**
 * order.types.js
 *
 * Foundational data shapes for the Orders module. Zero dependencies —
 * every other Orders file builds on this one.
 *
 * CORE PRINCIPLE, the deliberate OPPOSITE of Cart's "derive, don't
 * store": every price and name on an order item is FROZEN forever at
 * the moment of creation, never recalculated from live Product data
 * (DDD Section 4.12's core integrity rule). Cart must always show live
 * prices because nothing is final yet; an Order must freeze them
 * because something did become final — a customer's receipt must never
 * change just because a product's price changed afterward.
 *
 * FLAGGED SCOPE EXTENSION: DDD Section 4.11 only specified a
 * shippingAddress snapshot. This sprint explicitly also requires a
 * Billing Address Snapshot, so both are modeled here as independent
 * frozen copies.
 */

/**
 * Order lifecycle (DDD Section 8), with FULFILLED/DELIVERED per the DDD
 * and CANCELLED for this sprint's required status workflow. REFUNDED is
 * deliberately omitted — Payments/Refunds are out of scope this sprint.
 */
export const ORDER_STATUS = Object.freeze({
  PENDING: 'pending',
  PAID: 'paid',
  FULFILLED: 'fulfilled',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled',
});

/**
 * The valid state machine — DDD Business Rule BR-3's spirit ("only
 * status can transition") requires transitions themselves to be
 * validated, not just any-to-any. Cancellation is only reachable from
 * PENDING or PAID, matching real-world fulfillment logic.
 */
export const ORDER_STATUS_TRANSITIONS = Object.freeze({
  [ORDER_STATUS.PENDING]: [ORDER_STATUS.PAID, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.PAID]: [ORDER_STATUS.FULFILLED, ORDER_STATUS.CANCELLED],
  [ORDER_STATUS.FULFILLED]: [ORDER_STATUS.DELIVERED],
  [ORDER_STATUS.DELIVERED]: [],
  [ORDER_STATUS.CANCELLED]: [],
});

/**
 * @param {string} fromStatus
 * @param {string} toStatus
 * @returns {boolean}
 */
export function isValidStatusTransition(fromStatus, toStatus) {
  return ORDER_STATUS_TRANSITIONS[fromStatus]?.includes(toStatus) ?? false;
}

/**
 * @typedef {Object} AddressSnapshotDto
 * @property {string} [label]
 * @property {string} line1
 * @property {string} [line2]
 * @property {string} city
 * @property {string} [state]
 * @property {string} postalCode
 * @property {string} country
 */

/**
 * @typedef {Object} OrderItemDto
 * @property {string} productId - kept for traceability ONLY, never used to re-derive price/name
 * @property {string|null} variantId
 * @property {string} nameSnapshot - FROZEN at creation
 * @property {number} priceSnapshot - FROZEN at creation, integer minor units
 * @property {number} quantity
 * @property {number} lineTotal - FROZEN: priceSnapshot * quantity, computed ONCE at creation
 */

/**
 * @typedef {Object} OrderDto
 * @property {string} id
 * @property {string} orderNumber
 * @property {string} userId
 * @property {OrderItemDto[]} items
 * @property {string} status - one of ORDER_STATUS
 * @property {number} totalAmount - FROZEN: sum of all item lineTotals at creation
 * @property {string} currency
 * @property {AddressSnapshotDto} shippingAddress
 * @property {AddressSnapshotDto} billingAddress
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/**
 * Builds a frozen address snapshot sub-document from a User address
 * (or any address-shaped input) — an independent copy, never a
 * reference, per this sprint's explicit "immutable snapshot" rule.
 *
 * @param {Object} address
 */
export function toAddressSnapshot(address) {
  return {
    label: address.label,
    line1: address.line1,
    line2: address.line2,
    city: address.city,
    state: address.state,
    postalCode: address.postalCode,
    country: address.country,
  };
}

/**
 * Converts a raw embedded order item sub-document into its DTO shape.
 * Purely a passthrough/formatting step — never recalculates anything
 * from live Product data, since the whole point is that this data is
 * already frozen.
 *
 * @param {import('mongoose').Types.Subdocument} itemDoc
 * @returns {OrderItemDto}
 */
export function toOrderItemDto(itemDoc) {
  return {
    productId: itemDoc.productId.toString(),
    variantId: itemDoc.variantId ? itemDoc.variantId.toString() : null,
    nameSnapshot: itemDoc.nameSnapshot,
    priceSnapshot: itemDoc.priceSnapshot,
    quantity: itemDoc.quantity,
    lineTotal: itemDoc.priceSnapshot * itemDoc.quantity,
  };
}

/**
 * @param {import('mongoose').Document} orderDoc
 * @returns {OrderDto}
 */
export function toOrderDto(orderDoc) {
  return {
    id: orderDoc._id.toString(),
    orderNumber: orderDoc.orderNumber,
    userId: orderDoc.userId.toString(),
    items: orderDoc.items.map(toOrderItemDto),
    status: orderDoc.status,
    totalAmount: orderDoc.totalAmount,
    currency: orderDoc.currency,
    shippingAddress: toAddressSnapshot(orderDoc.shippingAddress),
    billingAddress: toAddressSnapshot(orderDoc.billingAddress),
    createdAt: orderDoc.createdAt ? orderDoc.createdAt.toISOString() : undefined,
    updatedAt: orderDoc.updatedAt ? orderDoc.updatedAt.toISOString() : undefined,
  };
}

export default {
  ORDER_STATUS,
  ORDER_STATUS_TRANSITIONS,
  isValidStatusTransition,
  toAddressSnapshot,
  toOrderItemDto,
  toOrderDto,
};
