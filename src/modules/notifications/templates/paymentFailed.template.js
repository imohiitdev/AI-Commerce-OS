import { assertRequiredFields, escapeHtml } from './templateHelpers.js';

/**
 * @typedef {Object} PaymentFailedData
 * @property {string} name
 * @property {string} orderNumber
 * @property {string} reason
 */

/**
 * @param {PaymentFailedData} data
 * @returns {{subject: string, html: string, text: string}}
 */
export function render(data) {
  assertRequiredFields(data, ['name', 'orderNumber', 'reason'], 'payment_failed');
  const name = escapeHtml(data.name);
  const orderNumber = escapeHtml(data.orderNumber);
  const reason = escapeHtml(data.reason);

  return {
    subject: `Payment failed for order ${data.orderNumber}`,
    html: `<p>Hi ${name},</p><p>Unfortunately, your payment for order <strong>${orderNumber}</strong> did not go through (${reason}). Your order has been cancelled. Please try again with a different payment method.</p>`,
    text: `Hi ${data.name},\n\nUnfortunately, your payment for order ${data.orderNumber} did not go through (${data.reason}). Your order has been cancelled. Please try again with a different payment method.`,
  };
}

export default { render };
