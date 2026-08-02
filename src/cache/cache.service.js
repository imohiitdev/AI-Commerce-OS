import { createInMemoryCacheProvider } from './inMemoryCacheProvider.js';
import { config } from '../config/env.js';

/**
 * cache.service.js
 *
 * Selects the CacheProvider implementation based on CACHE_DRIVER.
 * "redis" is a valid, documented config value (env.js's schema already
 * allows it) but has no implementation yet — this deliberately FAILS
 * LOUDLY at startup if selected, rather than silently falling back to
 * the in-memory provider. A silent fallback would be actively
 * dangerous: an operator who configured CACHE_DRIVER=redis, believing
 * cache state would be shared correctly across a multi-instance
 * deployment, would instead get per-instance, non-shared in-memory
 * state with no indication anything was wrong — exactly the kind of
 * surprising, hard-to-diagnose production behavior this whole sprint
 * exists to prevent.
 */

/**
 * @param {string} driver - 'memory' or 'redis'
 * @returns {import('./cacheProvider.types.js').CacheProvider}
 */
export function createCacheProvider(driver) {
  if (driver === 'redis') {
    throw new Error(
      'CACHE_DRIVER=redis is configured but not yet implemented. ' +
        'Set CACHE_DRIVER=memory, or implement a Redis CacheProvider ' +
        'satisfying the contract in cacheProvider.types.js.',
    );
  }
  return createInMemoryCacheProvider();
}

export const cache = createCacheProvider(config.cache.driver);

export default cache;
