import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { createSyncNotificationQueue } from '../../../src/modules/notifications/queue/notificationQueue.service.js';

/**
 * notificationQueue.test.js
 *
 * Formal, permanent test suite for Feature 2: the synchronous
 * Notification Queue. Confirms both the contract's correctness and the
 * one deliberate way it differs from the Event Bus — errors propagate
 * rather than being swallowed.
 */

describe('createSyncNotificationQueue', () => {
  it('throws if constructed without a processor function', () => {
    assert.throws(() => createSyncNotificationQueue(), /processor function/);
    assert.throws(() => createSyncNotificationQueue('not-a-function'), /processor function/);
  });

  it('invokes the processor with the exact job payload', async () => {
    let received = null;
    const queue = createSyncNotificationQueue(async (job) => {
      received = job;
    });
    await queue.enqueue({ recipient: 'x@example.com', templateKey: 'welcome_email' });
    assert.deepEqual(received, { recipient: 'x@example.com', templateKey: 'welcome_email' });
  });

  it('genuinely waits for an async processor to finish before enqueue() resolves', async () => {
    const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    let sideEffectRan = false;
    const queue = createSyncNotificationQueue(async () => {
      await delay(50);
      sideEffectRan = true;
    });

    await queue.enqueue({ job: 1 });
    assert.equal(
      sideEffectRan,
      true,
      'the processor must have fully completed by the time enqueue() resolves',
    );
  });

  it('propagates a processor error back to the caller (deliberately different from the Event Bus)', async () => {
    const queue = createSyncNotificationQueue(async () => {
      throw new Error('delivery failed');
    });
    await assert.rejects(() => queue.enqueue({ job: 1 }), /delivery failed/);
  });

  it('keeps separate queue instances fully independent', async () => {
    let queueACalls = 0;
    let queueBCalls = 0;
    const queueA = createSyncNotificationQueue(async () => {
      queueACalls += 1;
    });
    const queueB = createSyncNotificationQueue(async () => {
      queueBCalls += 1;
    });

    await queueA.enqueue({});
    assert.equal(queueACalls, 1);
    assert.equal(queueBCalls, 0);

    await queueB.enqueue({});
    assert.equal(queueACalls, 1);
    assert.equal(queueBCalls, 1);
  });

  it('processes each sequential enqueue call with its own correct job', async () => {
    const processed = [];
    const queue = createSyncNotificationQueue(async (job) => {
      processed.push(job.id);
    });

    await queue.enqueue({ id: 1 });
    await queue.enqueue({ id: 2 });
    await queue.enqueue({ id: 3 });

    assert.deepEqual(processed, [1, 2, 3]);
  });
});
