import { logger } from '../config/logger.js';

/**
 * eventBus.service.js
 *
 * The synchronous, in-process implementation of the EventBus contract
 * defined in eventBus.types.js. Exported as a ready-to-use singleton
 * instance, matching the same pragmatic pattern already used for
 * mockPaymentGateway in Sprint 8 — no DI container, just a directly
 * importable object satisfying the shared contract.
 *
 * ISOLATION GUARANTEE: every subscriber for an event runs independently
 * via Promise.allSettled, not sequential awaits. One subscriber
 * throwing, rejecting, or being slow can NEVER affect another
 * subscriber, and can NEVER propagate back to whatever published the
 * event. publish() itself never throws or rejects for a subscriber's
 * failure — only for a genuine misuse of this file's own API (e.g.,
 * subscribing a non-function).
 */

const subscribers = new Map();

/**
 * Publishes an event to every current subscriber. Resolves once all
 * subscribers have settled (success or handled failure) — callers may
 * await this for deterministic ordering (tests do), or fire it without
 * awaiting, since nothing bad happens either way.
 *
 * @param {string} eventName
 * @param {Object} payload
 * @returns {Promise<void>}
 */
async function publish(eventName, payload) {
  const handlers = subscribers.get(eventName);
  if (!handlers || handlers.size === 0) {
    return;
  }

  const results = await Promise.allSettled(
    Array.from(handlers).map((handler) => Promise.resolve().then(() => handler(payload))),
  );

  results.forEach((result) => {
    if (result.status === 'rejected') {
      logger.error('Event subscriber handler failed', {
        eventName,
        error: result.reason instanceof Error ? result.reason.message : String(result.reason),
      });
    }
  });
}

/**
 * Registers a handler for an event. Multiple handlers may subscribe to
 * the same event (this is how multiple future subscribers — AI
 * Services, Automation Engine, Analytics, Webhooks, and so on — will
 * all listen to the same events independently, without knowing about
 * each other).
 *
 * @param {string} eventName
 * @param {function(Object): (void|Promise<void>)} handler
 * @returns {function(): void} an unsubscribe function
 */
function subscribe(eventName, handler) {
  if (typeof handler !== 'function') {
    throw new Error('eventBus.subscribe requires a function handler.');
  }
  if (!subscribers.has(eventName)) {
    subscribers.set(eventName, new Set());
  }
  subscribers.get(eventName).add(handler);

  return function unsubscribe() {
    subscribers.get(eventName)?.delete(handler);
  };
}

/**
 * Test/diagnostic helper — not part of the shared EventBus contract,
 * but useful for confirming subscriber counts without reaching into
 * the module's private state directly.
 */
function subscriberCount(eventName) {
  return subscribers.get(eventName)?.size ?? 0;
}

export const eventBus = {
  publish,
  subscribe,
  subscriberCount,
};

export default eventBus;
