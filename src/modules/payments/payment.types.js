import { ORDER_STATUS } from '../orders/order.types.js';

/**
 * payment.types.js
 *
 * Foundational data shapes for the Payments module. Zero dependencies
 * on any Payments file — only reuses ORDER_STATUS from order.types.js
 * (a plain constants import, not a repository/model import, so this
 * does not violate the "Orders must never depend on Payments" rule —
 * the dependency here runs Payments -> Orders' types, which is
 * explicitly allowed; Orders never imports anything from Payments).
 *
 * RECONCILING THE TENSION FLAGGED AT THE START OF SPRINT 7: orders were
 * created directly from checkout with a PENDING status and immediate
 * inventory deduction, since Payments didn't exist yet — a deliberate,
 * temporary deviation, tracked in ROADMAP.md as needing resolution here.
 * This is that resolution: a SUCCEEDED payment moves its order
 * pending -> paid (via Orders' own validated transition, built in
 * Sprint 7); a FAILED payment moves its order to cancelled AND restores
 * the inventory deducted at order-creation time — exactly what DDD
 * Section 9 anticipated for order cancellation, applied here to the
 * payment-failure path specifically.
 *
 * GATEWAY-AGNOSTIC DESIGN (this sprint's explicit requirement):
 * payment.service.js will only ever call the PaymentGateway contract
 * documented below — never a concrete provider's SDK directly. The
 * Mock Payment Gateway (built later this sprint) is the first
 * implementation of that contract; a real Stripe/Razorpay/PayPal
 * adapter would implement the identical shape and be swapped in with
 * zero changes to business logic.
 */

/**
 * A payment's own lifecycle, separate from (but driving) its order's
 * lifecycle. PROCESSING exists for gateways with an async confirmation
 * step; the mock gateway may move through it quickly, but the state
 * exists now so a real, slower gateway doesn't require a schema change.
 */
export const PAYMENT_STATUS = Object.freeze({
  PENDING: 'pending',
  PROCESSING: 'processing',
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
  CANCELLED: 'cancelled',
});

/**
 * The valid state machine, same "transitions must be validated"
 * principle already established for Orders in Sprint 7. SUCCEEDED and
 * FAILED are terminal for a given Payment record — a retry after
 * failure creates a NEW Payment record referencing the same order,
 * preserving one immutable history per attempt rather than mutating a
 * failed one back to pending.
 */
export const PAYMENT_STATUS_TRANSITIONS = Object.freeze({
  [PAYMENT_STATUS.PENDING]: [
    PAYMENT_STATUS.PROCESSING,
    PAYMENT_STATUS.FAILED,
    PAYMENT_STATUS.CANCELLED,
  ],
  [PAYMENT_STATUS.PROCESSING]: [PAYMENT_STATUS.SUCCEEDED, PAYMENT_STATUS.FAILED],
  [PAYMENT_STATUS.SUCCEEDED]: [],
  [PAYMENT_STATUS.FAILED]: [],
  [PAYMENT_STATUS.CANCELLED]: [],
});

/**
 * @param {string} fromStatus
 * @param {string} toStatus
 * @returns {boolean}
 */
export function isValidPaymentStatusTransition(fromStatus, toStatus) {
  return PAYMENT_STATUS_TRANSITIONS[fromStatus]?.includes(toStatus) ?? false;
}

/**
 * Maps a payment outcome to the order status it should drive, per the
 * reconciliation documented above. Centralized here so payment.service.js
 * has one place to look this up rather than re-deriving the mapping
 * inline wherever it's needed.
 */
export const ORDER_STATUS_FOR_PAYMENT_OUTCOME = Object.freeze({
  [PAYMENT_STATUS.SUCCEEDED]: ORDER_STATUS.PAID,
  [PAYMENT_STATUS.FAILED]: ORDER_STATUS.CANCELLED,
});

/**
 * Which real-world processor issued/will issue a payment. MOCK is the
 * only one actually implemented this sprint; the others are listed
 * here to make the intended extension point explicit from day one,
 * per this sprint's explicit gateway-agnostic requirement.
 */
export const GATEWAY_PROVIDER = Object.freeze({
  MOCK: 'mock',
  STRIPE: 'stripe',
  RAZORPAY: 'razorpay',
  PAYPAL: 'paypal',
});

/**
 * Every meaningful event in a payment's lifecycle gets its own
 * immutable audit record with one of these actions — mirroring the
 * append-only StockAdjustment pattern from Inventory (Sprint 5).
 */
export const PAYMENT_AUDIT_ACTION = Object.freeze({
  INTENT_CREATED: 'intent_created',
  GATEWAY_CONFIRMATION_ATTEMPTED: 'gateway_confirmation_attempted',
  GATEWAY_SUCCEEDED: 'gateway_succeeded',
  GATEWAY_FAILED: 'gateway_failed',
  ORDER_UPDATED: 'order_updated',
  DUPLICATE_REQUEST_IGNORED: 'duplicate_request_ignored',
});

/**
 * THE GATEWAY CONTRACT every provider implementation (mock now, real
 * providers later) must conform to. payment.service.js only ever calls
 * these two methods on whatever gateway it's given — never anything
 * provider-specific — which is what makes swapping providers later a
 * zero-business-logic-change operation.
 *
 * @typedef {Object} PaymentGateway
 * @property {function({amount: number, currency: string, metadata: Object}): Promise<{gatewayReference: string, clientSecret: string}>} createIntent
 * @property {function(string): Promise<{status: string, failureReason: string|null}>} confirmIntent - takes a gatewayReference, returns a raw gateway-side status to be mapped to PAYMENT_STATUS
 */

/**
 * @typedef {Object} PaymentDto
 * @property {string} id
 * @property {string} orderId
 * @property {string} userId
 * @property {string} idempotencyKey
 * @property {string} provider - one of GATEWAY_PROVIDER
 * @property {string|null} gatewayReference
 * @property {number} amount - integer minor units, snapshotted from the order at intent-creation time
 * @property {string} currency
 * @property {string} status - one of PAYMENT_STATUS
 * @property {string|null} failureReason
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/**
 * @typedef {Object} PaymentAuditDto
 * @property {string} id
 * @property {string} paymentId
 * @property {string} action - one of PAYMENT_AUDIT_ACTION
 * @property {Object} detail
 * @property {string} createdAt
 */

/**
 * @param {import('mongoose').Document} paymentDoc
 * @returns {PaymentDto}
 */
export function toPaymentDto(paymentDoc) {
  return {
    id: paymentDoc._id.toString(),
    orderId: paymentDoc.orderId.toString(),
    userId: paymentDoc.userId.toString(),
    idempotencyKey: paymentDoc.idempotencyKey,
    provider: paymentDoc.provider,
    gatewayReference: paymentDoc.gatewayReference || null,
    amount: paymentDoc.amount,
    currency: paymentDoc.currency,
    status: paymentDoc.status,
    failureReason: paymentDoc.failureReason || null,
    createdAt: paymentDoc.createdAt ? paymentDoc.createdAt.toISOString() : undefined,
    updatedAt: paymentDoc.updatedAt ? paymentDoc.updatedAt.toISOString() : undefined,
  };
}

/**
 * @param {import('mongoose').Document} auditDoc
 * @returns {PaymentAuditDto}
 */
export function toPaymentAuditDto(auditDoc) {
  return {
    id: auditDoc._id.toString(),
    paymentId: auditDoc.paymentId.toString(),
    action: auditDoc.action,
    detail: auditDoc.detail || {},
    createdAt: auditDoc.createdAt ? auditDoc.createdAt.toISOString() : undefined,
  };
}

export default {
  PAYMENT_STATUS,
  PAYMENT_STATUS_TRANSITIONS,
  isValidPaymentStatusTransition,
  ORDER_STATUS_FOR_PAYMENT_OUTCOME,
  GATEWAY_PROVIDER,
  PAYMENT_AUDIT_ACTION,
  toPaymentDto,
  toPaymentAuditDto,
};
