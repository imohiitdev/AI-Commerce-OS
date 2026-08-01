/**
 * notification.types.js
 *
 * Foundational data shapes for the Notification Platform. Zero
 * dependencies on any other Notifications file — every other file in
 * this module builds on this one.
 *
 * DEPENDENCY INVERSION: business modules never call a specific channel
 * or provider. They publish a domain event on the Event Bus; the
 * Notification Platform subscribes and decides internally which
 * channel/provider/template to use. Within the platform itself, the
 * same inversion principle continues one level down: notification.service.js
 * calls only the NotificationProvider and NotificationQueue CONTRACTS
 * defined below — never a concrete provider (NodeMailer) directly.
 *
 * CHANNEL SCOPE: NOTIFICATION_CHANNEL currently defines only EMAIL.
 * Adding SMS/WhatsApp/Push/Slack/Discord/Webhook/Teams later requires
 * no change to this file's shape or to notification.service.js's logic
 * — just a new enum value, a new provider file implementing the same
 * NotificationProvider contract, and a registry entry mapping the new
 * channel to it. That is the concrete meaning of "architecture to
 * support future channels without implementing them now."
 */

export const NOTIFICATION_CHANNEL = Object.freeze({
  EMAIL: 'email',
});

/**
 * A notification's lifecycle. One record per logical notification
 * (see notification.model.js) — status/error reflect the LATEST
 * outcome, not a history of every attempt.
 */
export const NOTIFICATION_STATUS = Object.freeze({
  PENDING: 'pending',
  SENT: 'sent',
  FAILED: 'failed',
});

/**
 * Every currently-in-scope reusable template. Matches this sprint's
 * explicit template list, PLUS one flagged addition: ORDER_CANCELLED.
 * The sprint's own Business Events list requires "Order Cancelled" as
 * an in-scope event, but the Templates list has no distinct template
 * for it. Reusing PAYMENT_FAILED's copy would be wrong — Orders
 * (Sprint 7) allows an admin to cancel an order directly via
 * PATCH /admin/orders/:id/status, entirely independent of any payment
 * failure, so a customer could receive "your payment failed" messaging
 * for a cancellation that had nothing to do with payment. Added as its
 * own template instead.
 */
export const TEMPLATE_KEY = Object.freeze({
  WELCOME_EMAIL: 'welcome_email',
  VERIFY_EMAIL: 'verify_email',
  RESET_PASSWORD: 'reset_password',
  PAYMENT_SUCCESS: 'payment_success',
  PAYMENT_FAILED: 'payment_failed',
  ORDER_CONFIRMATION: 'order_confirmation',
  ORDER_CANCELLED: 'order_cancelled',
  LOW_STOCK_ALERT: 'low_stock_alert',
});

/**
 * THE PROVIDER CONTRACT every channel implementation must satisfy.
 * notification.service.js calls only this shape — never a concrete
 * provider's SDK. The current (only) implementation is the NodeMailer
 * email provider; a real SendGrid/SES/Mailgun/Resend/Postmark adapter,
 * or an entirely different channel's provider, would implement this
 * exact same shape.
 *
 * @typedef {Object} NotificationProvider
 * @property {function({to: string, subject: string, html: string, text?: string}): Promise<{success: boolean, providerMessageId: string|null, error: string|null}>} send
 */

/**
 * THE QUEUE CONTRACT — see queue/notificationQueue.service.js for the
 * synchronous, in-process implementation. A future distributed queue
 * (BullMQ, SQS, etc.) would implement this exact shape.
 *
 * @typedef {Object} NotificationQueue
 * @property {function(Object): Promise<void>} enqueue
 */

/**
 * @typedef {Object} NotificationDto
 * @property {string} id
 * @property {string|null} userId
 * @property {string} recipient
 * @property {string} channel - one of NOTIFICATION_CHANNEL
 * @property {string} providerName - the specific implementation used (e.g. "nodemailer")
 * @property {string} templateKey - one of TEMPLATE_KEY
 * @property {string} status - one of NOTIFICATION_STATUS
 * @property {string|null} error
 * @property {number} deliveryAttempt
 * @property {Object} metadata
 * @property {string} createdAt
 * @property {string} updatedAt
 */

/**
 * @param {import('mongoose').Document} doc
 * @returns {NotificationDto}
 */
export function toNotificationDto(doc) {
  return {
    id: doc._id.toString(),
    userId: doc.userId ? doc.userId.toString() : null,
    recipient: doc.recipient,
    channel: doc.channel,
    providerName: doc.providerName,
    templateKey: doc.templateKey,
    status: doc.status,
    error: doc.error || null,
    deliveryAttempt: doc.deliveryAttempt,
    metadata: doc.metadata || {},
    createdAt: doc.createdAt ? doc.createdAt.toISOString() : undefined,
    updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : undefined,
  };
}

export default {
  NOTIFICATION_CHANNEL,
  NOTIFICATION_STATUS,
  TEMPLATE_KEY,
  toNotificationDto,
};
