/**
 * notificationQueue.service.js
 *
 * The synchronous, in-process implementation of the NotificationQueue
 * contract defined in notification.types.js. This is the third
 * application of the same proven pattern already used twice in this
 * codebase (PaymentGateway in Sprint 8, the Event Bus earlier this
 * sprint): a stable contract now, a synchronous implementation for
 * this sprint, and a real distributed queue (BullMQ, SQS, Azure Queue,
 * Google Pub/Sub, RabbitMQ) swappable in later with zero changes to
 * whatever calls enqueue().
 *
 * DELIBERATELY DIFFERENT FROM THE EVENT BUS: a queue is a direct
 * hand-off to ONE specific processor, not a broadcast to many
 * independent subscribers. A processing failure here PROPAGATES back
 * to the caller — it is not swallowed. Retrying is a notification-
 * specific business decision that belongs in notification.service.js,
 * not a generic behavior this abstraction should impose on every
 * possible future use of a queue.
 *
 * HONEST CHARACTERISTIC: this implementation holds no actual backlog —
 * enqueue() processes its job immediately, in the same call, so there
 * is no real "queue size" to report. A real distributed queue would
 * have genuine state to inspect; this one does not, and no diagnostic
 * method is provided that would imply otherwise.
 */

/**
 * Creates a queue instance bound to a specific processor function. A
 * future distributed queue implementation would instead push the job
 * onto a broker and return immediately, letting a separate worker
 * process invoke this SAME processor function later, asynchronously,
 * out of band from the original enqueue() call — but the call site
 * (whatever calls enqueue()) would not need to change at all.
 *
 * @param {function(Object): Promise<void>} processor
 * @returns {import('../notification.types.js').NotificationQueue}
 */
export function createSyncNotificationQueue(processor) {
  if (typeof processor !== 'function') {
    throw new Error('createSyncNotificationQueue requires a processor function.');
  }

  async function enqueue(job) {
    await processor(job);
  }

  return { enqueue };
}

export default createSyncNotificationQueue;
