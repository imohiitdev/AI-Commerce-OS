import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { createInMemoryCacheProvider } from '../../../src/cache/inMemoryCacheProvider.js';
import { createCacheProvider } from '../../../src/cache/cache.service.js';

/**
 * cache.test.js
 *
 * Formal, permanent test suite for Feature 4's cache abstraction.
 * Confirms the in-memory implementation's actual behavior (not just
 * its interface shape) and the driver-selection logic's fail-loud
 * guarantee for the not-yet-implemented redis option.
 */

describe('inMemoryCacheProvider — basic operations', () => {
  it('returns undefined for a missing key', async () => {
    const cache = createInMemoryCacheProvider();
    assert.equal(await cache.get('missing'), undefined);
  });

  it('returns exactly what was set', async () => {
    const cache = createInMemoryCacheProvider();
    await cache.set('key1', { value: 'hello' });
    const result = await cache.get('key1');
    assert.equal(result.value, 'hello');
  });

  it('delete removes a key', async () => {
    const cache = createInMemoryCacheProvider();
    await cache.set('key1', 'x');
    await cache.delete('key1');
    assert.equal(await cache.get('key1'), undefined);
  });

  it('clear removes every key', async () => {
    const cache = createInMemoryCacheProvider();
    await cache.set('a', 1);
    await cache.set('b', 2);
    await cache.clear();
    assert.equal(await cache.get('a'), undefined);
    assert.equal(await cache.get('b'), undefined);
  });
});

describe('inMemoryCacheProvider — TTL and bounded size', () => {
  it('a value expires after its TTL', async () => {
    const cache = createInMemoryCacheProvider();
    await cache.set('expiring', 'value', 0.05);
    assert.equal(await cache.get('expiring'), 'value');
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.equal(await cache.get('expiring'), undefined);
  });

  it('evicts the least-recently-used entry once over maxEntries', async () => {
    const cache = createInMemoryCacheProvider({ maxEntries: 3 });
    await cache.set('k1', 1);
    await cache.set('k2', 2);
    await cache.set('k3', 3);
    await cache.set('k4', 4);
    assert.equal(await cache.get('k1'), undefined);
    assert.equal(await cache.get('k4'), 4);
  });
});

describe('cache.service — driver selection', () => {
  it('produces a working provider for the memory driver', async () => {
    const provider = createCacheProvider('memory');
    await provider.set('x', 'y');
    assert.equal(await provider.get('x'), 'y');
  });

  it('fails loudly for the redis driver rather than silently falling back to memory', () => {
    assert.throws(() => createCacheProvider('redis'), /not yet implemented/);
  });
});
