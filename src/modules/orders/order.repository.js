import { Order } from './order.model.js';

/**
 * order.repository.js — sole data access for the Order collection.
 * Called exclusively by order.service.js. Status-transition VALIDATION
 * lives in the service, not here — this file performs the raw update
 * only once the service has already confirmed the transition is legal.
 *
 * Cursor-based pagination reuses the exact same pattern established in
 * products.repository.js (DDD Section 12) — order history has the same
 * "many records, paginate by recency" shape.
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
  const results = await Order.find(fullFilter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1);

  const hasMore = results.length > limit;
  const page = results.slice(0, limit);

  return {
    items: page,
    nextCursor: hasMore ? encodeCursor(page[page.length - 1]) : null,
  };
}

export async function createOrder(data) {
  return Order.create(data);
}

export async function findById(id) {
  return Order.findById(id);
}

export async function findByOrderNumber(orderNumber) {
  return Order.findOne({ orderNumber });
}

/**
 * Scoped lookup — a customer can only fetch their OWN order by number,
 * never anyone else's, enforced right at the query level rather than
 * relying solely on a later ownership check in application code.
 */
export async function findByOrderNumberForUser(orderNumber, userId) {
  return Order.findOne({ orderNumber, userId });
}

export async function updateStatus(id, newStatus) {
  return Order.findByIdAndUpdate(id, { status: newStatus }, { new: true });
}

export async function listForUser(userId, { limit, cursor } = {}) {
  return paginate({ userId }, { limit, cursor });
}

export async function listForAdmin({ status, limit, cursor } = {}) {
  const filter = {};
  if (status) filter.status = status;
  return paginate(filter, { limit, cursor });
}

export default {
  createOrder,
  findById,
  findByOrderNumber,
  findByOrderNumberForUser,
  updateStatus,
  listForUser,
  listForAdmin,
};
