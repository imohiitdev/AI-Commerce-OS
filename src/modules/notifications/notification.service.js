import { createSyncNotificationQueue } from './queue/notificationQueue.service.js';
import {
  createNodemailerEmailProvider,
  createSmtpTransportFromEnv,
} from './providers/nodemailerEmailProvider.service.js';
import { renderTemplate } from './templates/template.registry.js';
import {
  create as createHistoryRecord,
  update as updateHistoryRecord,
  findById as findHistoryById,
  listForUser,
  listAll,
} from './notification.repository.js';
import {
  toNotificationDto,
  NOTIFICATION_STATUS,
  NOTIFICATION_CHANNEL,
} from './notification.types.js';
import { eventBus } from '../../events/eventBus.service.js';
import { DOMAIN_EVENTS } from '../../events/eventBus.types.js';
import { logger } from '../../config/logger.js';

/**
 * notification.service.js
 *
 * The facade tying the whole Notification Platform together. This is
 * the ONLY file in the platform that knows about the Event Bus, the
 * queue, the provider registry, and the template registry all at
 * once — every other file only knows its own one piece.
 *
 * DEPENDENCY INJECTION, matching every pattern established this
 * sprint: createNotificationService(deps) builds a fully working
 * instance from injected dependencies (a provider registry and,
 * optionally, a queue), so tests can construct their own instance with
 * stub providers — no real SMTP, no real database, no real network
 * required anywhere in this file's own tests.
 *
 * A JOB IS PLAIN, SERIALIZABLE DATA, deliberately — not a closure. A
 * real distributed queue (BullMQ, SQS, etc.) needs to transmit a job
 * to a remote worker, which means it must be JSON-serializable. This
 * is what "queue-ready" concretely requires: the job shape enqueued
 * here (notificationId, channel, recipient, subject, html, text) could
 * be sent over a real network exactly as-is.
 *
 * NEVER THROWS FOR A DELIVERY FAILURE: sendNotification() records a
 * failure in history and logs it — it never propagates a delivery
 * problem back to whatever called it. This is what makes it safe to
 * call from an Event Bus subscriber (or, later, directly from a
 * business module) without any risk of a notification problem
 * breaking the business operation that triggered it.
 */

const MAX_DELIVERY_ATTEMPTS = 3;

/**
 * @param {Object} deps
 * @param {Object.<string, import('./notification.types.js').NotificationProvider>} deps.providerRegistry
 * @param {import('./notification.types.js').NotificationQueue} [deps.queue] - if omitted, a sync queue bound to this service's own processor is created
 */
export function createNotificationService({ providerRegistry, queue: injectedQueue }) {
  async function processDeliveryJob(job) {
    const { notificationId, channel, recipient, subject, html, text } = job;
    const provider = providerRegistry[channel];

    let lastError = null;
    let succeeded = false;
    let providerMessageId = null;

    for (let attempt = 1; attempt <= MAX_DELIVERY_ATTEMPTS; attempt += 1) {
      // eslint-disable-next-line no-await-in-loop -- retries are inherently sequential, not parallelizable
      const result = await provider.send({ to: recipient, subject, html, text });
      // eslint-disable-next-line no-await-in-loop
      await updateHistoryRecord(notificationId, { deliveryAttempt: attempt });
      if (result.success) {
        succeeded = true;
        providerMessageId = result.providerMessageId;
        break;
      }
      lastError = result.error;
    }

    if (succeeded) {
      await updateHistoryRecord(notificationId, {
        status: NOTIFICATION_STATUS.SENT,
        error: null,
      });
    } else {
      await updateHistoryRecord(notificationId, {
        status: NOTIFICATION_STATUS.FAILED,
        error: lastError,
      });
      logger.error('Notification delivery failed after all retry attempts', {
        notificationId,
        channel,
        error: lastError,
      });
    }

    return { succeeded, providerMessageId };
  }

  const queue = injectedQueue || createSyncNotificationQueue(processDeliveryJob);

  /**
   * The core send function. Renders the template, creates a history
   * record, and enqueues delivery. Never throws for a delivery
   * failure — only for a genuine programmer error (an unregistered
   * channel, an unregistered template, or missing template data).
   */
  async function sendNotification({
    userId = null,
    recipient,
    channel,
    templateKey,
    templateData,
    metadata = {},
  }) {
    const provider = providerRegistry[channel];
    if (!provider) {
      throw new Error(`No provider registered for channel "${channel}".`);
    }

    const rendered = renderTemplate(templateKey, templateData);

    const historyDoc = await createHistoryRecord({
      userId,
      recipient,
      channel,
      providerName: 'nodemailer',
      templateKey,
      metadata,
    });

    try {
      await queue.enqueue({
        notificationId: historyDoc._id.toString(),
        channel,
        recipient,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
      });
    } catch (err) {
      await updateHistoryRecord(historyDoc._id, {
        status: NOTIFICATION_STATUS.FAILED,
        error: err.message,
      });
      logger.error('Unexpected error while enqueueing a notification', {
        notificationId: historyDoc._id.toString(),
        error: err.message,
      });
    }

    const finalRecord = await findHistoryById(historyDoc._id);
    return toNotificationDto(finalRecord);
  }

  async function getHistoryForUser(userId, options) {
    const { items, nextCursor } = await listForUser(userId, options);
    return { notifications: items.map(toNotificationDto), nextCursor };
  }

  async function getAllHistory(options) {
    const { items, nextCursor } = await listAll(options);
    return { notifications: items.map(toNotificationDto), nextCursor };
  }

  async function getNotificationById(id) {
    const doc = await findHistoryById(id);
    return doc ? toNotificationDto(doc) : null;
  }

  return {
    sendNotification,
    getHistoryForUser,
    getAllHistory,
    getNotificationById,
  };
}

/**
 * The default, real instance — real NodeMailer provider (built from
 * environment configuration), real synchronous queue. This is what
 * registerSubscriptions binds to the Event Bus for actual application
 * use.
 */
export const notificationService = createNotificationService({
  providerRegistry: {
    [NOTIFICATION_CHANNEL.EMAIL]: createNodemailerEmailProvider(createSmtpTransportFromEnv()),
  },
});

/**
 * Maps each in-scope domain event to the notification it should
 * trigger. Documents the EXACT payload shape each event is expected to
 * carry — this is what the final, deferred wiring step (publishing
 * these events from completed modules) must match. Subscribing here
 * does NOT touch any completed module; only the future PUBLISH side
 * does, which remains deliberately deferred.
 */
export function registerSubscriptions(service = notificationService) {
  const unsubscribers = [];

  unsubscribers.push(
    eventBus.subscribe(DOMAIN_EVENTS.USER_REGISTERED, (payload) =>
      service.sendNotification({
        userId: payload.userId,
        recipient: payload.email,
        channel: NOTIFICATION_CHANNEL.EMAIL,
        templateKey: 'welcome_email',
        templateData: { name: payload.name },
        metadata: { event: DOMAIN_EVENTS.USER_REGISTERED },
      }),
    ),
  );

  unsubscribers.push(
    eventBus.subscribe(DOMAIN_EVENTS.EMAIL_VERIFICATION_REQUESTED, (payload) =>
      service.sendNotification({
        userId: payload.userId,
        recipient: payload.email,
        channel: NOTIFICATION_CHANNEL.EMAIL,
        templateKey: 'verify_email',
        templateData: { name: payload.name, verificationUrl: payload.verificationUrl },
        metadata: { event: DOMAIN_EVENTS.EMAIL_VERIFICATION_REQUESTED },
      }),
    ),
  );

  unsubscribers.push(
    eventBus.subscribe(DOMAIN_EVENTS.PASSWORD_RESET_REQUESTED, (payload) =>
      service.sendNotification({
        userId: payload.userId,
        recipient: payload.email,
        channel: NOTIFICATION_CHANNEL.EMAIL,
        templateKey: 'reset_password',
        templateData: { name: payload.name, resetUrl: payload.resetUrl },
        metadata: { event: DOMAIN_EVENTS.PASSWORD_RESET_REQUESTED },
      }),
    ),
  );

  unsubscribers.push(
    eventBus.subscribe(DOMAIN_EVENTS.ORDER_CREATED, (payload) =>
      service.sendNotification({
        userId: payload.userId,
        recipient: payload.email,
        channel: NOTIFICATION_CHANNEL.EMAIL,
        templateKey: 'order_confirmation',
        templateData: {
          name: payload.name,
          orderNumber: payload.orderNumber,
          items: payload.items,
          totalAmount: payload.totalAmount,
          currency: payload.currency,
        },
        metadata: { event: DOMAIN_EVENTS.ORDER_CREATED, orderId: payload.orderId },
      }),
    ),
  );

  unsubscribers.push(
    eventBus.subscribe(DOMAIN_EVENTS.ORDER_CANCELLED, (payload) =>
      service.sendNotification({
        userId: payload.userId,
        recipient: payload.email,
        channel: NOTIFICATION_CHANNEL.EMAIL,
        templateKey: 'order_cancelled',
        templateData: {
          name: payload.name,
          orderNumber: payload.orderNumber,
          reason: payload.reason,
        },
        metadata: { event: DOMAIN_EVENTS.ORDER_CANCELLED, orderId: payload.orderId },
      }),
    ),
  );

  unsubscribers.push(
    eventBus.subscribe(DOMAIN_EVENTS.PAYMENT_SUCCEEDED, (payload) =>
      service.sendNotification({
        userId: payload.userId,
        recipient: payload.email,
        channel: NOTIFICATION_CHANNEL.EMAIL,
        templateKey: 'payment_success',
        templateData: {
          name: payload.name,
          orderNumber: payload.orderNumber,
          amount: payload.amount,
          currency: payload.currency,
        },
        metadata: { event: DOMAIN_EVENTS.PAYMENT_SUCCEEDED, paymentId: payload.paymentId },
      }),
    ),
  );

  unsubscribers.push(
    eventBus.subscribe(DOMAIN_EVENTS.PAYMENT_FAILED, (payload) =>
      service.sendNotification({
        userId: payload.userId,
        recipient: payload.email,
        channel: NOTIFICATION_CHANNEL.EMAIL,
        templateKey: 'payment_failed',
        templateData: {
          name: payload.name,
          orderNumber: payload.orderNumber,
          reason: payload.reason,
        },
        metadata: { event: DOMAIN_EVENTS.PAYMENT_FAILED, paymentId: payload.paymentId },
      }),
    ),
  );

  unsubscribers.push(
    eventBus.subscribe(DOMAIN_EVENTS.INVENTORY_LOW_STOCK, (payload) =>
      service.sendNotification({
        recipient: payload.adminEmail,
        channel: NOTIFICATION_CHANNEL.EMAIL,
        templateKey: 'low_stock_alert',
        templateData: {
          productName: payload.productName,
          sku: payload.sku,
          availableQuantity: payload.availableQuantity,
          threshold: payload.threshold,
        },
        metadata: { event: DOMAIN_EVENTS.INVENTORY_LOW_STOCK, productId: payload.productId },
      }),
    ),
  );

  // No template/notification is sent for this event this sprint — it
  // is informational/audit in nature (Inventory's own StockAdjustment
  // trail already records it), but the subscription mechanism is
  // demonstrated and ready for a future subscriber (e.g., Analytics)
  // that DOES want to act on it.
  unsubscribers.push(
    eventBus.subscribe(DOMAIN_EVENTS.INVENTORY_RESTORED, (payload) => {
      logger.info('Inventory restored event received (no notification sent for this event)', {
        productId: payload.productId,
      });
    }),
  );

  return function unregisterAll() {
    unsubscribers.forEach((unsubscribe) => unsubscribe());
  };
}

export default {
  createNotificationService,
  notificationService,
  registerSubscriptions,
};
