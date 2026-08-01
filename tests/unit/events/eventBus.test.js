import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { eventBus } from '../../../src/events/eventBus.service.js';
import { DOMAIN_EVENTS } from '../../../src/events/eventBus.types.js';

/**
 * eventBus.test.js
 *
 * Formal, permanent test suite for the internal Event Bus — the
 * foundational decoupling mechanism the entire Notification Platform
 * (and every future subscriber: AI Services, Automation Engine,
 * Analytics, Webhooks, Slack, WhatsApp, n8n, Zapier) depends on.
 *
 * Each test uses its own uniquely-named event to avoid any cross-test
 * interference, and unsubscribes everything it registers.
 */

describe('eventBus', () => {
  it('delivers the exact payload to a subscriber', async () => {
    let received = null;
    const unsubscribe = eventBus.subscribe('test.basic', (payload) => {
      received = payload;
    });
    await eventBus.publish('test.basic', { foo: 'bar' });
    assert.equal(received?.foo, 'bar');
    unsubscribe();
  });

  it('delivers to multiple independent subscribers on the same event', async () => {
    let a = false;
    let b = false;
    let c = false;
    const u1 = eventBus.subscribe('test.multi', () => {
      a = true;
    });
    const u2 = eventBus.subscribe('test.multi', () => {
      b = true;
    });
    const u3 = eventBus.subscribe('test.multi', async () => {
      c = true;
    });
    await eventBus.publish('test.multi', {});
    assert.ok(a && b && c);
    u1();
    u2();
    u3();
  });

  it('isolates a throwing subscriber from other subscribers', async () => {
    let goodSubscriberRan = false;
    const u1 = eventBus.subscribe('test.isolation', () => {
      throw new Error('subscriber A deliberately fails');
    });
    const u2 = eventBus.subscribe('test.isolation', () => {
      goodSubscriberRan = true;
    });
    await eventBus.publish('test.isolation', {});
    assert.equal(goodSubscriberRan, true);
    u1();
    u2();
  });

  it('never throws or rejects when a synchronous subscriber throws', async () => {
    const unsubscribe = eventBus.subscribe('test.no-throw', () => {
      throw new Error('should not escape');
    });
    await assert.doesNotReject(() => eventBus.publish('test.no-throw', {}));
    unsubscribe();
  });

  it('never throws or rejects when an async subscriber rejects', async () => {
    const unsubscribe = eventBus.subscribe('test.no-reject', async () => {
      throw new Error('async rejection');
    });
    await assert.doesNotReject(() => eventBus.publish('test.no-reject', {}));
    unsubscribe();
  });

  it('safely no-ops when publishing to an event with no subscribers', async () => {
    await assert.doesNotReject(() => eventBus.publish('test.nobody-listening', { data: 123 }));
  });

  it('stops delivering to a handler after unsubscribe', async () => {
    let callCount = 0;
    const unsubscribe = eventBus.subscribe('test.unsub', () => {
      callCount += 1;
    });
    await eventBus.publish('test.unsub', {});
    assert.equal(callCount, 1);
    unsubscribe();
    await eventBus.publish('test.unsub', {});
    assert.equal(callCount, 1);
  });

  it('rejects a non-function handler', () => {
    assert.throws(() => eventBus.subscribe('test.bad', 'not-a-function'), /function handler/);
  });

  it('subscriberCount reflects registration and removal accurately', () => {
    assert.equal(eventBus.subscriberCount('test.never-used'), 0);
    const u1 = eventBus.subscribe('test.count', () => {});
    const u2 = eventBus.subscribe('test.count', () => {});
    assert.equal(eventBus.subscriberCount('test.count'), 2);
    u1();
    assert.equal(eventBus.subscriberCount('test.count'), 1);
    u2();
    assert.equal(eventBus.subscriberCount('test.count'), 0);
  });

  it('runs subscribers concurrently, not sequentially', async () => {
    const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const u1 = eventBus.subscribe('test.concurrency', async () => delay(100));
    const u2 = eventBus.subscribe('test.concurrency', async () => delay(100));
    const u3 = eventBus.subscribe('test.concurrency', async () => delay(100));

    const start = Date.now();
    await eventBus.publish('test.concurrency', {});
    const elapsed = Date.now() - start;

    assert.ok(elapsed < 250, `expected concurrent execution (~100ms), took ${elapsed}ms`);
    u1();
    u2();
    u3();
  });

  it('keeps different events fully isolated from each other', async () => {
    let eventAReceived = false;
    let eventBReceived = false;
    const u1 = eventBus.subscribe('test.event-a', () => {
      eventAReceived = true;
    });
    const u2 = eventBus.subscribe('test.event-b', () => {
      eventBReceived = true;
    });
    await eventBus.publish('test.event-a', {});
    assert.equal(eventAReceived, true);
    assert.equal(eventBReceived, false);
    u1();
    u2();
  });

  it('defines the expected set of domain event constants', () => {
    assert.equal(Object.keys(DOMAIN_EVENTS).length, 9);
    assert.equal(DOMAIN_EVENTS.ORDER_CREATED, 'order.created');
    assert.equal(DOMAIN_EVENTS.PAYMENT_SUCCEEDED, 'payment.succeeded');
    assert.equal(DOMAIN_EVENTS.PAYMENT_FAILED, 'payment.failed');
  });
});
