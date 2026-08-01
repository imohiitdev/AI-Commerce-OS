import { assertRequiredFields, escapeHtml, formatCurrency } from './templateHelpers.js';

/**
 * @typedef {Object} OrderConfirmationItem
 * @property {string} name
 * @property {number} quantity
 * @property {number} priceSnapshot - integer minor units
 */

/**
 * @typedef {Object} OrderConfirmationData
 * @property {string} name
 * @property {string} orderNumber
 * @property {OrderConfirmationItem[]} items
 * @property {number} totalAmount - integer minor units
 * @property {string} currency
 */

/**
 * @param {OrderConfirmationData} data
 * @returns {{subject: string, html: string, text: string}}
 */
export function render(data) {
  assertRequiredFields(
    data,
    ['name', 'orderNumber', 'items', 'totalAmount', 'currency'],
    'order_confirmation',
  );
  if (!Array.isArray(data.items) || data.items.length === 0) {
    throw new Error('order_confirmation template requires a non-empty items array.');
  }

  const name = escapeHtml(data.name);
  const orderNumber = escapeHtml(data.orderNumber);
  const formattedTotal = formatCurrency(data.totalAmount, data.currency);

  const itemRowsHtml = data.items
    .map(
      (item) =>
        `<li>${escapeHtml(item.name)} — qty ${escapeHtml(item.quantity)} — ${escapeHtml(
          formatCurrency(item.priceSnapshot, data.currency),
        )} each</li>`,
    )
    .join('');
  const itemRowsText = data.items
    .map(
      (item) =>
        `  - ${item.name} — qty ${item.quantity} — ${formatCurrency(item.priceSnapshot, data.currency)} each`,
    )
    .join('\n');

  return {
    subject: `Your order ${data.orderNumber} is confirmed`,
    html: `<p>Hi ${name},</p><p>Thanks for your order! Here's a summary of order <strong>${orderNumber}</strong>:</p><ul>${itemRowsHtml}</ul><p>Total: <strong>${escapeHtml(formattedTotal)}</strong></p>`,
    text: `Hi ${data.name},\n\nThanks for your order! Here's a summary of order ${data.orderNumber}:\n\n${itemRowsText}\n\nTotal: ${formattedTotal}`,
  };
}

export default { render };
