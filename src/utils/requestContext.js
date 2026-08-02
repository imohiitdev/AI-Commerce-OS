import { AsyncLocalStorage } from 'node:async_hooks';

/**
 * requestContext.js
 *
 * Sprint 10 fix for a real, confirmed gap: correlation IDs were never
 * reaching business-logic logs. Every logger.* call inside
 * src/modules/ (6 total) was missing requestId entirely, making
 * critical error logs untraceable back to the request that caused
 * them.
 *
 * Uses Node's built-in AsyncLocalStorage — the standard mechanism for
 * this exact problem. requestId.middleware.js establishes the context
 * once per request; logger.js reads it automatically. This requires
 * ZERO changes to any existing logger.* call site anywhere in the
 * codebase — the whole point is that propagation is automatic, not
 * something every call site needs to remember to do.
 *
 * AsyncLocalStorage correctly follows async/await chains, Promise
 * chains (including Promise.allSettled), and therefore also the
 * synchronous Notification Queue's processing and the Event Bus's
 * subscriber handlers — all triggered from within a request's context
 * will correctly carry that request's ID, even though they execute
 * "after" the triggering call. This is a natural, valuable property of
 * this sprint's still-synchronous design; it would need reconsidering
 * if the queue becomes a truly separate-process distributed worker
 * later, but that is an appropriately deferred future concern.
 */

const asyncLocalStorage = new AsyncLocalStorage();

/**
 * @param {Object} context
 * @param {function(): *} callback
 */
export function runWithRequestContext(context, callback) {
  return asyncLocalStorage.run(context, callback);
}

/**
 * @returns {Object|undefined} the current context, or undefined if
 *   called outside any request (e.g. during startup or a background task)
 */
export function getRequestContext() {
  return asyncLocalStorage.getStore();
}

/**
 * @returns {string|undefined}
 */
export function getRequestId() {
  return asyncLocalStorage.getStore()?.requestId;
}

export default {
  runWithRequestContext,
  getRequestContext,
  getRequestId,
};
