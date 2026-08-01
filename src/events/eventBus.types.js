/**
 * eventBus.types.js
 *
 * Foundational contract and event name constants for the internal
 * Event Bus. Zero dependencies — this is pure infrastructure, with no
 * coupling to any business module.
 *
 * THE CONTRACT (dependency inversion): any current or future Event Bus
 * implementation — this sprint's in-process one, or a later distributed
 * one (Kafka, SNS, etc.) — must satisfy this same shape. Nothing that
 * publishes or subscribes needs to know which implementation is behind
 * it, mirroring the exact pattern already proven for PaymentGateway in
 * Sprint 8.
 *
 * EVENT NAMES ARE NOT A CLOSED SET. The bus itself places no
 * restriction on what string an event name can be — adding a new event
 * later (e.g., a future "Login Alert" or "Admin Broadcast") requires
 * zero changes to the bus, only a new constant here and a publish call
 * wherever that event actually occurs. This file defines constants only
 * for the events THIS sprint's scope actually needs a publisher for —
 * per the sprint's own instruction not to implement future events now,
 * only to support them architecturally.
 */

/**
 * @typedef {Object} EventBus
 * @property {function(string, Object): Promise<void>} publish
 * @property {function(string, function(Object): (void|Promise<void>)): function(): void} subscribe - returns an unsubscribe function
 */

/**
 * Canonical domain event names for this sprint's in-scope business
 * events. Dot-namespaced, matching the examples given when this
 * architecture was requested (e.g. "order.created").
 */
export const DOMAIN_EVENTS = Object.freeze({
  USER_REGISTERED: 'user.registered',
  EMAIL_VERIFICATION_REQUESTED: 'user.email_verification_requested',
  PASSWORD_RESET_REQUESTED: 'user.password_reset_requested',
  ORDER_CREATED: 'order.created',
  ORDER_CANCELLED: 'order.cancelled',
  PAYMENT_SUCCEEDED: 'payment.succeeded',
  PAYMENT_FAILED: 'payment.failed',
  INVENTORY_LOW_STOCK: 'inventory.low_stock',
  INVENTORY_RESTORED: 'inventory.restored',
});

export default {
  DOMAIN_EVENTS,
};
