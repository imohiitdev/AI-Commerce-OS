/**
 * templateHelpers.js
 *
 * Shared helpers used across every Notification template.
 *
 * assertRequiredFields is this project's "strongly typed template"
 * interpretation: since this codebase has no compile-time type system,
 * strong typing here means real, enforced runtime validation — a
 * template throws a clear, specific error before ever producing a
 * broken or incomplete email, rather than silently rendering with
 * missing data.
 *
 * escapeHtml exists for a real, if modest, injection concern: several
 * templates interpolate user-supplied strings (like a customer's name)
 * directly into an HTML email body. Escaping them is simply correct
 * practice, not something explicitly requested but worth doing right.
 */

/**
 * @param {Object} data
 * @param {string[]} fields
 * @param {string} templateName
 * @throws {Error} if any required field is missing or null/undefined
 */
export function assertRequiredFields(data, fields, templateName) {
  const missing = fields.filter((field) => data?.[field] === undefined || data?.[field] === null);
  if (missing.length > 0) {
    throw new Error(`${templateName} template is missing required field(s): ${missing.join(', ')}`);
  }
}

/**
 * Formats integer minor units (this project's established pricing
 * convention throughout) into a human-readable currency string.
 * Assumes a 2-decimal-place currency (USD), consistent with this
 * project's existing single-currency assumption — not a new
 * limitation introduced here.
 *
 * @param {number} amountMinorUnits
 * @param {string} [currencyCode]
 * @returns {string}
 */
export function formatCurrency(amountMinorUnits, currencyCode = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency: currencyCode }).format(
    amountMinorUnits / 100,
  );
}

const HTML_ESCAPE_MAP = Object.freeze({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
});

/**
 * @param {*} value
 * @returns {string}
 */
export function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => HTML_ESCAPE_MAP[char]);
}

export default {
  assertRequiredFields,
  formatCurrency,
  escapeHtml,
};
