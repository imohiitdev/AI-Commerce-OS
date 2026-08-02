/**
 * cacheProvider.types.js
 *
 * The contract every cache implementation must satisfy — the fourth
 * application of the same contract-now/implementation-later pattern
 * already proven in this codebase (PaymentGateway in Sprint 8, the
 * Event Bus and the Notification Queue in Sprint 9). The current, only
 * implementation is in-memory (inMemoryCacheProvider.js); a real Redis
 * implementation could satisfy this exact same shape later with zero
 * changes to any caller.
 *
 * DELIBERATELY NOT WIRED into any completed business module's read
 * paths in this sprint. Building the abstraction is this sprint's
 * explicit scope ("optional cache abstraction"); actually caching a
 * specific completed module's reads would mean modifying that
 * module's repository or service for a performance reason, not a
 * critical defect — the same category of change Sprint 9 deliberately
 * held back as a separate, explicitly-approved final step. This
 * abstraction is built, tested, and ready; using it anywhere specific
 * is a distinct decision, flagged for explicit confirmation rather
 * than assumed.
 */

/**
 * @typedef {Object} CacheProvider
 * @property {function(string): Promise<*|undefined>} get - undefined if the key is missing or expired
 * @property {function(string, *, number=): Promise<void>} set - ttlSeconds is optional; omitted means the provider's own default
 * @property {function(string): Promise<void>} delete
 * @property {function(): Promise<void>} clear
 */

export default {};
