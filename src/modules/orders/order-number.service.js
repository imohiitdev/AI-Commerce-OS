import crypto from 'crypto';
import { findByOrderNumber } from './order.repository.js';

/**
 * order-number.service.js
 *
 * Generates unique, human-readable order numbers in the form
 * ORD-YYYYMMDD-XXXXXX (6 random uppercase hex characters).
 *
 * A random collision is astronomically unlikely (16^6 ≈ 16.7 million
 * combinations per calendar day), but per this project's established
 * "verify, don't assume" discipline — the same reasoning behind Auth's
 * explicit pre-registration email check and Products'/Inventory's
 * explicit conflict checks before insert — uniqueness is verified
 * against the database HERE, in the one place that generates numbers,
 * rather than deferred to every future caller to catch a raw MongoDB
 * duplicate-key error after a failed insert.
 */

const MAX_ATTEMPTS = 5;

function buildCandidate() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randomPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `ORD-${datePart}-${randomPart}`;
}

/**
 * @returns {Promise<string>} a verified-unique order number
 * @throws {Error} if MAX_ATTEMPTS consecutive candidates all collide
 *   (a scenario so unlikely it would itself indicate something else is
 *   wrong — e.g. a broken random source — worth surfacing loudly rather
 *   than silently retrying forever)
 */
export async function generateOrderNumber() {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt += 1) {
    const candidate = buildCandidate();
    // eslint-disable-next-line no-await-in-loop -- sequential verification is intentional here, not a batch operation
    const existing = await findByOrderNumber(candidate);
    if (!existing) {
      return candidate;
    }
  }
  throw new Error('Failed to generate a unique order number after multiple attempts.');
}

export default {
  generateOrderNumber,
};
