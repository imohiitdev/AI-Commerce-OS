import { Payment } from './payment.model.js';
import { PaymentAudit } from './paymentAudit.model.js';

/**
 * payment.repository.js
 *
 * The only file permitted to query Payment and PaymentAudit directly —
 * called exclusively by payment.service.js. Deliberately "dumb": the
 * idempotency LOOKUP lives here (findByIdempotencyKey), but the
 * DECISION of what to do with an existing match (return it as-is?
 * ignore the new request?) is a business rule left entirely to the
 * service, per this project's established repository/service split.
 *
 * Cursor-based pagination reuses the exact same pattern established in
 * products.repository.js and order.repository.js (DDD Section 12).
 */

function encodeCursor(doc) {
  return Buffer.from(JSON.stringify({ createdAt: doc.createdAt, id: doc._id.toString() })).toString(
    'base64',
  );
}

function decodeCursorFilter(cursor) {
  if (!cursor) return {};
  let decoded;
  try {
    decoded = JSON.parse(Buffer.from(cursor, 'base64').toString('utf-8'));
  } catch {
    return {};
  }
  return {
    $or: [
      { createdAt: { $lt: new Date(decoded.createdAt) } },
      { createdAt: new Date(decoded.createdAt), _id: { $lt: decoded.id } },
    ],
  };
}

async function paginate(filter, { limit = 20, cursor } = {}) {
  const fullFilter = { ...filter, ...decodeCursorFilter(cursor) };
  const results = await Payment.find(fullFilter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1);

  const hasMore = results.length > limit;
  const page = results.slice(0, limit);

  return {
    items: page,
    nextCursor: hasMore ? encodeCursor(page[page.length - 1]) : null,
  };
}

// ============================================================
// Payment
// ============================================================

export async function findByIdempotencyKey(idempotencyKey) {
  return Payment.findOne({ idempotencyKey });
}

export async function createPayment(data) {
  return Payment.create(data);
}

export async function findById(id) {
  return Payment.findById(id);
}

export async function findByOrderId(orderId) {
  return Payment.find({ orderId }).sort({ createdAt: -1 });
}

export async function updatePayment(id, updates) {
  return Payment.findByIdAndUpdate(id, updates, { new: true, runValidators: true });
}

export async function listForUser(userId, { limit, cursor } = {}) {
  return paginate({ userId }, { limit, cursor });
}

// ============================================================
// PaymentAudit
// ============================================================

export async function createAuditRecord(data) {
  return PaymentAudit.create(data);
}

export async function listAuditForPayment(paymentId, { limit = 50 } = {}) {
  return PaymentAudit.find({ paymentId }).sort({ createdAt: -1 }).limit(limit);
}

export async function listAuditForOrder(orderId, { limit = 50 } = {}) {
  return PaymentAudit.find({ orderId }).sort({ createdAt: -1 }).limit(limit);
}

export default {
  findByIdempotencyKey,
  createPayment,
  findById,
  findByOrderId,
  updatePayment,
  listForUser,
  createAuditRecord,
  listAuditForPayment,
  listAuditForOrder,
};
