import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { Notification } from '../../../src/modules/notifications/notification.model.js';
import {
  createNotificationService,
  registerSubscriptions,
} from '../../../src/modules/notifications/notification.service.js';
import { createSyncNotificationQueue } from '../../../src/modules/notifications/queue/notificationQueue.service.js';
import {
  NOTIFICATION_CHANNEL,
  NOTIFICATION_STATUS,
} from '../../../src/modules/notifications/notification.types.js';
import { eventBus } from '../../../src/events/eventBus.service.js';
import { DOMAIN_EVENTS } from '../../../src/events/eventBus.types.js';

/**
 * notification.service.test.js
 *
 * Formal, permanent test suite for Feature 5: the Notification Service
 * facade and its Event Bus subscriptions. Everything here uses fully
 * injected, stub dependencies — no real SMTP, no real database, no
 * real network. The Notification model's statics are mocked via
 * node:test's t.mock.method (the same pattern used throughout this
 * project), since notification.service.js imports specific named
 * functions from the repository, which cannot be monkey-patched
 * directly as ES module live bindings.
 */

function makeStore() {
  const store = [];
  let idCounter = 1;
  return {
    store,
    nextId: () => `notif-${idCounter++}`,
  };
}

function wireNotificationModelMocks(t, { store, nextId }) {
  t.mock.method(Notification, 'create', async (data) => {
    const doc = {
      _id: nextId(),
      status: NOTIFICATION_STATUS.PENDING,
      deliveryAttempt: 0,
      error: null,
      metadata: {},
      createdAt: new Date(),
      updatedAt: new Date(),
      ...data,
    };
    store.push(doc);
    return doc;
  });
  t.mock.method(Notification, 'findById', (id) => ({
    then(resolve) {
      resolve(store.find((d) => d._id === id) || null);
    },
  }));
  t.mock.method(Notification, 'findByIdAndUpdate', async (id, updates) => {
    const doc = store.find((d) => d._id === id);
    if (!doc) return null;
    Object.assign(doc, updates);
    return { ...doc };
  });
}

function stubProvider(sendImpl) {
  return { send: sendImpl };
}

describe('notification.service — sendNotification', () => {
  it('sends successfully on the first attempt', async (t) => {
    const shared = makeStore();
    wireNotificationModelMocks(t, shared);

    let sendCallCount = 0;
    const service = createNotificationService({
      providerRegistry: {
        [NOTIFICATION_CHANNEL.EMAIL]: stubProvider(async () => {
          sendCallCount += 1;
          return { success: true, providerMessageId: 'msg-1', error: null };
        }),
      },
    });

    const result = await service.sendNotification({
      userId: 'user-1',
      recipient: 'x@example.com',
      channel: NOTIFICATION_CHANNEL.EMAIL,
      templateKey: 'welcome_email',
      templateData: { name: 'Ada' },
    });

    assert.equal(result.status, 'sent');
    assert.equal(result.deliveryAttempt, 1);
    assert.equal(sendCallCount, 1);
  });

  it('retries on failure and succeeds on a later attempt', async (t) => {
    const shared = makeStore();
    wireNotificationModelMocks(t, shared);

    let attempts = 0;
    const service = createNotificationService({
      providerRegistry: {
        [NOTIFICATION_CHANNEL.EMAIL]: stubProvider(async () => {
          attempts += 1;
          if (attempts < 3) {
            return { success: false, providerMessageId: null, error: 'temporary failure' };
          }
          return { success: true, providerMessageId: 'msg-2', error: null };
        }),
      },
    });

    const result = await service.sendNotification({
      recipient: 'x@example.com',
      channel: NOTIFICATION_CHANNEL.EMAIL,
      templateKey: 'welcome_email',
      templateData: { name: 'Ada' },
    });

    assert.equal(result.status, 'sent');
    assert.equal(result.deliveryAttempt, 3);
    assert.equal(attempts, 3);
  });

  it('records a failure after exhausting all retry attempts, without ever throwing', async (t) => {
    const shared = makeStore();
    wireNotificationModelMocks(t, shared);

    let attempts = 0;
    const service = createNotificationService({
      providerRegistry: {
        [NOTIFICATION_CHANNEL.EMAIL]: stubProvider(async () => {
          attempts += 1;
          return { success: false, providerMessageId: null, error: 'permanent failure' };
        }),
      },
    });

    const result = await service.sendNotification({
      recipient: 'x@example.com',
      channel: NOTIFICATION_CHANNEL.EMAIL,
      templateKey: 'welcome_email',
      templateData: { name: 'Ada' },
    });

    assert.equal(result.status, 'failed');
    assert.equal(result.error, 'permanent failure');
    assert.equal(attempts, 3, 'must have attempted exactly MAX_DELIVERY_ATTEMPTS times');
  });

  it('throws for an unregistered channel (a genuine programmer error, not a delivery failure)', async (t) => {
    const shared = makeStore();
    wireNotificationModelMocks(t, shared);

    const service = createNotificationService({ providerRegistry: {} });

    await assert.rejects(
      () =>
        service.sendNotification({
          recipient: 'x@example.com',
          channel: 'sms',
          templateKey: 'welcome_email',
          templateData: { name: 'Ada' },
        }),
      /No provider registered for channel "sms"/,
    );
  });

  it('throws for missing template data (also a programmer error)', async (t) => {
    const shared = makeStore();
    wireNotificationModelMocks(t, shared);

    const service = createNotificationService({
      providerRegistry: {
        [NOTIFICATION_CHANNEL.EMAIL]: stubProvider(async () => ({
          success: true,
          providerMessageId: 'x',
          error: null,
        })),
      },
    });

    await assert.rejects(
      () =>
        service.sendNotification({
          recipient: 'x@example.com',
          channel: NOTIFICATION_CHANNEL.EMAIL,
          templateKey: 'welcome_email',
          templateData: {},
        }),
      /missing required field/,
    );
  });

  it('uses an injected queue when provided, instead of creating its own', async (t) => {
    const shared = makeStore();
    wireNotificationModelMocks(t, shared);

    let enqueueCalled = false;
    const customQueue = createSyncNotificationQueue(async (job) => {
      enqueueCalled = true;
      assert.equal(job.recipient, 'x@example.com');
    });

    const service = createNotificationService({
      providerRegistry: {
        [NOTIFICATION_CHANNEL.EMAIL]: stubProvider(async () => ({ success: true })),
      },
      queue: customQueue,
    });

    await service.sendNotification({
      recipient: 'x@example.com',
      channel: NOTIFICATION_CHANNEL.EMAIL,
      templateKey: 'welcome_email',
      templateData: { name: 'Ada' },
    });

    assert.equal(enqueueCalled, true);
  });

  it('getNotificationById returns the correct notification, or null if not found', async (t) => {
    const shared = makeStore();
    wireNotificationModelMocks(t, shared);

    const service = createNotificationService({
      providerRegistry: {
        [NOTIFICATION_CHANNEL.EMAIL]: stubProvider(async () => ({
          success: true,
          providerMessageId: 'x',
          error: null,
        })),
      },
    });

    const sent = await service.sendNotification({
      recipient: 'x@example.com',
      channel: NOTIFICATION_CHANNEL.EMAIL,
      templateKey: 'welcome_email',
      templateData: { name: 'Ada' },
    });

    const found = await service.getNotificationById(sent.id);
    assert.equal(found.id, sent.id);

    const notFound = await service.getNotificationById('does-not-exist');
    assert.equal(notFound, null);
  });
});

describe('notification.service — registerSubscriptions', () => {
  it('maps USER_REGISTERED to a welcome_email notification with the correct data', async () => {
    let captured = null;
    const stubService = {
      sendNotification: async (params) => {
        captured = params;
      },
    };
    const unregister = registerSubscriptions(stubService);

    await eventBus.publish(DOMAIN_EVENTS.USER_REGISTERED, {
      userId: 'user-1',
      email: 'ada@example.com',
      name: 'Ada',
    });

    assert.equal(captured.recipient, 'ada@example.com');
    assert.equal(captured.templateKey, 'welcome_email');
    assert.equal(captured.templateData.name, 'Ada');
    unregister();
  });

  it('maps PAYMENT_FAILED to a payment_failed notification with the correct data', async () => {
    let captured = null;
    const stubService = {
      sendNotification: async (params) => {
        captured = params;
      },
    };
    const unregister = registerSubscriptions(stubService);

    await eventBus.publish(DOMAIN_EVENTS.PAYMENT_FAILED, {
      userId: 'user-1',
      email: 'ada@example.com',
      name: 'Ada',
      orderNumber: 'ORD-1',
      reason: 'card_declined',
      paymentId: 'pay-1',
    });

    assert.equal(captured.templateKey, 'payment_failed');
    assert.equal(captured.templateData.reason, 'card_declined');
    unregister();
  });

  it('maps INVENTORY_LOW_STOCK to an admin-facing low_stock_alert with no userId', async () => {
    let captured = null;
    const stubService = {
      sendNotification: async (params) => {
        captured = params;
      },
    };
    const unregister = registerSubscriptions(stubService);

    await eventBus.publish(DOMAIN_EVENTS.INVENTORY_LOW_STOCK, {
      adminEmail: 'admin@example.com',
      productName: 'Widget',
      sku: 'WID-1',
      availableQuantity: 2,
      threshold: 5,
      productId: 'prod-1',
    });

    assert.equal(captured.recipient, 'admin@example.com');
    assert.equal(captured.templateKey, 'low_stock_alert');
    assert.equal(captured.userId, undefined);
    unregister();
  });

  it('does NOT call sendNotification for INVENTORY_RESTORED (informational only this sprint)', async () => {
    let sendNotificationCalled = false;
    const stubService = {
      sendNotification: async () => {
        sendNotificationCalled = true;
      },
    };
    const unregister = registerSubscriptions(stubService);

    await eventBus.publish(DOMAIN_EVENTS.INVENTORY_RESTORED, { productId: 'prod-1' });

    assert.equal(sendNotificationCalled, false);
    unregister();
  });

  it('unregisterAll() stops all subscriptions from this registration', async () => {
    let callCount = 0;
    const stubService = {
      sendNotification: async () => {
        callCount += 1;
      },
    };
    const unregister = registerSubscriptions(stubService);

    await eventBus.publish(DOMAIN_EVENTS.USER_REGISTERED, { email: 'x@example.com', name: 'X' });
    assert.equal(callCount, 1);

    unregister();

    await eventBus.publish(DOMAIN_EVENTS.USER_REGISTERED, { email: 'x@example.com', name: 'X' });
    assert.equal(callCount, 1, 'should not have increased after unregistering');
  });
});
