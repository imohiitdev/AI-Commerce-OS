import { assertRequiredFields, escapeHtml } from './templateHelpers.js';

/**
 * Admin-facing, not customer-facing — this template has no customer
 * name field, reflecting the actual nature of the "Low Inventory"
 * business event as an internal operational alert.
 *
 * @typedef {Object} LowStockAlertData
 * @property {string} productName
 * @property {string} sku
 * @property {number} availableQuantity
 * @property {number} threshold
 */

/**
 * @param {LowStockAlertData} data
 * @returns {{subject: string, html: string, text: string}}
 */
export function render(data) {
  assertRequiredFields(
    data,
    ['productName', 'sku', 'availableQuantity', 'threshold'],
    'low_stock_alert',
  );
  const productName = escapeHtml(data.productName);
  const sku = escapeHtml(data.sku);

  return {
    subject: `Low stock alert: ${data.productName}`,
    html: `<p><strong>${productName}</strong> (SKU: ${sku}) is running low — only ${escapeHtml(data.availableQuantity)} available, at or below the threshold of ${escapeHtml(data.threshold)}.</p>`,
    text: `${data.productName} (SKU: ${data.sku}) is running low — only ${data.availableQuantity} available, at or below the threshold of ${data.threshold}.`,
  };
}

export default { render };
