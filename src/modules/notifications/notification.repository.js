import { Notification } from './notification.model.js';

/**
 * notification.repository.js
 *
 * The only file permitted to query the Notification collection
 * directly — called exclusively by notification.service.js. Cursor-
 * based pagination reuses the exact same pattern established across
 * every prior module (DDD Section 12).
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
  const results = await Notification.find(fullFilter)
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit + 1);

  const hasMore = results.length > limit;
  const page = results.slice(0, limit);

  return {
    items: page,
    nextCursor: hasMore ? encodeCursor(page[page.length - 1]) : null,
  };
}

export async function create(data) {
  return Notification.create(data);
}

export async function findById(id) {
  return Notification.findById(id);
}

export async function update(id, updates) {
  return Notification.findByIdAndUpdate(id, updates, { new: true, runValidators: true });
}

export async function listForUser(userId, { limit, cursor } = {}) {
  return paginate({ userId }, { limit, cursor });
}

export async function listAll({ status, channel, limit, cursor } = {}) {
  const filter = {};
  if (status) filter.status = status;
  if (channel) filter.channel = channel;
  return paginate(filter, { limit, cursor });
}

export default {
  create,
  findById,
  update,
  listForUser,
  listAll,
};
