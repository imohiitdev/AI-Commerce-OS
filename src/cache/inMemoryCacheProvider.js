import { LRUCache } from 'lru-cache';
import { config } from '../config/env.js';

/**
 * inMemoryCacheProvider.js
 *
 * The current, only implementation of the CacheProvider contract.
 * Uses lru-cache (bounded by both entry count and per-entry TTL) rather
 * than a plain Map, which would grow unbounded and could itself become
 * a memory-exhaustion vector under real traffic — an in-memory cache
 * with no size bound is not meaningfully safer than no cache at all.
 *
 * KNOWN, EXPLICITLY FLAGGED LIMITATION: this state lives in a single
 * process. It is not shared across multiple instances of this app
 * running behind a load balancer — each instance would have its own,
 * independent cache, and invalidating a key on one instance does not
 * invalidate it on any other. This mirrors the exact same honest
 * framing already applied to the rate limiter's in-memory store this
 * same sprint. A real Redis implementation of this same contract would
 * close this gap for a multi-instance deployment.
 */

const MAX_ENTRIES = 1000;

/**
 * @param {Object} [options]
 * @param {number} [options.maxEntries]
 * @param {number} [options.defaultTtlSeconds]
 * @returns {import('./cacheProvider.types.js').CacheProvider}
 */
export function createInMemoryCacheProvider({
  maxEntries = MAX_ENTRIES,
  defaultTtlSeconds = config.cache.defaultTtlSeconds,
} = {}) {
  const store = new LRUCache({ max: maxEntries });

  async function get(key) {
    return store.get(key);
  }

  async function set(key, value, ttlSeconds = defaultTtlSeconds) {
    store.set(key, value, { ttl: ttlSeconds * 1000 });
  }

  async function del(key) {
    store.delete(key);
  }

  async function clear() {
    store.clear();
  }

  return { get, set, delete: del, clear };
}

export default createInMemoryCacheProvider;
