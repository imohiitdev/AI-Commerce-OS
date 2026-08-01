import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';

import {
  NOTIFICATION_CHANNEL,
  NOTIFICATION_STATUS,
  TEMPLATE_KEY,
  toNotificationDto,
} from '../../../src/modules/notifications/notification.types.js';
import { Notification } from '../../../src/modules/notifications/notification.model.js';
import * as notificationRepository from '../../../src/modules/notifications/notification.repository.js';

/**
 * notification.foundation.test.js
 *
 * Formal, permanent test suite for Feature 1 of the Notification
 * Platform: types/DTOs, the persistence model, and the repository.
 * Organized in three tiers, matching the pattern established in
 * auth.test.js:
 *
 *   1. Pure unit tests — the DTO mapper (no mocking needed).
 *   2. Schema validation tests — Mongoose validateSync (no DB needed).
 *   3. Repository tests — Notification model statics mocked via
 *      node:test's built-in t.mock.method, which auto-restores after
 *      each test.
 */

function fakeQuery(result) {
  return {
    then(resolve, reject) {
      Promise.resolve(result).then(resolve, reject);
    },
  };
}

function fakeSortableQuery(results) {
  const chain = {
    limit: (n) => Promise.resolve(results.slice(0, n)),
  };
  return { sort: () => chain };
}

// ============================================================
// Tier 1: toNotificationDto (pure, no mocking)
// ============================================================

describe('notification.types — toNotificationDto', () => {
  it('maps every field correctly, including null defaults', () => {
    const doc = {
      _id: { toString: () => 'notif-1' },
      userId: { toString: () => 'user-1' },
      recipient: 'someone@example.com',
      channel: NOTIFICATION_CHANNEL.EMAIL,
      providerName: 'nodemailer',
      templateKey: TEMPLATE_KEY.WELCOME_EMAIL,
      status: NOTIFICATION_STATUS.SENT,
      error: null,
      deliveryAttempt: 1,
      metadata: { orderId: 'order-1' },
      createdAt: new Date('2026-01-01T00:00:00Z'),
      updatedAt: new Date('2026-01-01T00:00:05Z'),
    };
    const dto = toNotificationDto(doc);
    assert.equal(dto.id, 'notif-1');
    assert.equal(dto.userId, 'user-1');
    assert.equal(dto.recipient, 'someone@example.com');
    assert.equal(dto.channel, 'email');
    assert.equal(dto.providerName, 'nodemailer');
    assert.equal(dto.templateKey, 'welcome_email');
    assert.equal(dto.status, 'sent');
    assert.equal(dto.error, null);
    assert.equal(dto.deliveryAttempt, 1);
    assert.deepEqual(dto.metadata, { orderId: 'order-1' });
  });

  it('normalizes a missing userId to null, not undefined', () => {
    const doc = {
      _id: { toString: () => 'notif-2' },
      userId: null,
      recipient: 'someone@example.com',
      channel: NOTIFICATION_CHANNEL.EMAIL,
      providerName: 'nodemailer',
      templateKey: TEMPLATE_KEY.RESET_PASSWORD,
      status: NOTIFICATION_STATUS.PENDING,
      deliveryAttempt: 0,
    };
    const dto = toNotificationDto(doc);
    assert.equal(dto.userId, null);
    assert.equal(dto.error, null);
    assert.deepEqual(dto.metadata, {});
  });
});

// ============================================================
// Tier 2: Schema validation (no DB needed)
// ============================================================

describe('Notification model validation', () => {
  it('validates a correct minimal document with expected defaults', () => {
    const doc = new Notification({
      recipient: 'someone@example.com',
      channel: NOTIFICATION_CHANNEL.EMAIL,
      providerName: 'nodemailer',
      templateKey: TEMPLATE_KEY.WELCOME_EMAIL,
    });
    assert.equal(doc.validateSync(), undefined);
    assert.equal(doc.status, NOTIFICATION_STATUS.PENDING);
    assert.equal(doc.deliveryAttempt, 0);
    assert.equal(doc.userId, null);
    assert.deepEqual(doc.metadata, {});
  });

  it('rejects missing required fields', () => {
    const doc = new Notification({});
    const err = doc.validateSync();
    assert.ok(err);
    assert.ok('recipient' in err.errors);
    assert.ok('channel' in err.errors);
    assert.ok('providerName' in err.errors);
    assert.ok('templateKey' in err.errors);
  });

  it('rejects an invalid channel', () => {
    const doc = new Notification({
      recipient: 'x@example.com',
      channel: 'carrier_pigeon',
      providerName: 'nodemailer',
      templateKey: TEMPLATE_KEY.WELCOME_EMAIL,
    });
    assert.ok(doc.validateSync());
  });

  it('rejects an invalid templateKey', () => {
    const doc = new Notification({
      recipient: 'x@example.com',
      channel: NOTIFICATION_CHANNEL.EMAIL,
      providerName: 'nodemailer',
      templateKey: 'made_up_template',
    });
    assert.ok(doc.validateSync());
  });

  it('rejects an invalid status', () => {
    const doc = new Notification({
      recipient: 'x@example.com',
      channel: NOTIFICATION_CHANNEL.EMAIL,
      providerName: 'nodemailer',
      templateKey: TEMPLATE_KEY.WELCOME_EMAIL,
      status: 'delivered_yesterday',
    });
    assert.ok(doc.validateSync());
  });

  it('rejects a decimal deliveryAttempt', () => {
    const doc = new Notification({
      recipient: 'x@example.com',
      channel: NOTIFICATION_CHANNEL.EMAIL,
      providerName: 'nodemailer',
      templateKey: TEMPLATE_KEY.WELCOME_EMAIL,
      deliveryAttempt: 1.5,
    });
    assert.ok(doc.validateSync());
  });

  it('rejects a negative deliveryAttempt', () => {
    const doc = new Notification({
      recipient: 'x@example.com',
      channel: NOTIFICATION_CHANNEL.EMAIL,
      providerName: 'nodemailer',
      templateKey: TEMPLATE_KEY.WELCOME_EMAIL,
      deliveryAttempt: -1,
    });
    assert.ok(doc.validateSync());
  });

  it('registers exactly the expected indexes, with no duplicates', () => {
    const indexes = Notification.schema.indexes();
    assert.equal(indexes.length, 3);
  });
});

// ============================================================
// Tier 3: Repository (Notification model statics mocked)
// ============================================================

describe('notification.repository', () => {
  it('create() passes data straight through to Notification.create', async (t) => {
    const created = { _id: 'notif-1', recipient: 'x@example.com' };
    t.mock.method(Notification, 'create', async (data) => ({ ...created, ...data }));
    const result = await notificationRepository.create({ recipient: 'x@example.com' });
    assert.equal(result.recipient, 'x@example.com');
  });

  it('findById() returns the matching document', async (t) => {
    const fake = { _id: 'notif-2', recipient: 'y@example.com' };
    t.mock.method(Notification, 'findById', () => fakeQuery(fake));
    const result = await notificationRepository.findById('notif-2');
    assert.equal(result.recipient, 'y@example.com');
  });

  it('update() applies a partial update and returns the new document', async (t) => {
    t.mock.method(Notification, 'findByIdAndUpdate', async (id, updates) => ({
      _id: id,
      status: updates.status,
      deliveryAttempt: updates.deliveryAttempt,
    }));
    const result = await notificationRepository.update('notif-3', {
      status: NOTIFICATION_STATUS.SENT,
      deliveryAttempt: 2,
    });
    assert.equal(result.status, 'sent');
    assert.equal(result.deliveryAttempt, 2);
  });

  it('listForUser() scopes the query to the given userId', async (t) => {
    let capturedFilter = null;
    t.mock.method(Notification, 'find', (filter) => {
      capturedFilter = filter;
      return fakeSortableQuery([{ _id: 'n1', userId: 'user-1', createdAt: new Date() }]);
    });
    const result = await notificationRepository.listForUser('user-1', { limit: 10 });
    assert.equal(capturedFilter.userId, 'user-1');
    assert.equal(result.items.length, 1);
    assert.equal(result.nextCursor, null);
  });

  it('listAll() applies optional status and channel filters', async (t) => {
    let capturedFilter = null;
    t.mock.method(Notification, 'find', (filter) => {
      capturedFilter = filter;
      return fakeSortableQuery([]);
    });
    await notificationRepository.listAll({
      status: NOTIFICATION_STATUS.FAILED,
      channel: NOTIFICATION_CHANNEL.EMAIL,
      limit: 10,
    });
    assert.equal(capturedFilter.status, 'failed');
    assert.equal(capturedFilter.channel, 'email');
  });

  it('listAll() with no filters returns everything (empty filter object)', async (t) => {
    let capturedFilter = null;
    t.mock.method(Notification, 'find', (filter) => {
      capturedFilter = filter;
      return fakeSortableQuery([]);
    });
    await notificationRepository.listAll({ limit: 10 });
    assert.deepEqual(capturedFilter, {});
  });

  it('pagination correctly signals nextCursor when more results exist than the limit', async (t) => {
    const now = Date.now();
    const fakeResults = Array.from({ length: 3 }, (_, i) => ({
      _id: new mongoose.Types.ObjectId(),
      userId: 'user-1',
      createdAt: new Date(now - i * 1000),
    }));
    t.mock.method(Notification, 'find', () => fakeSortableQuery(fakeResults));
    const result = await notificationRepository.listForUser('user-1', { limit: 2 });
    assert.equal(result.items.length, 2);
    assert.notEqual(result.nextCursor, null);
  });
});
