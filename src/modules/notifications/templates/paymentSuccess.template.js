import { assertRequiredFields, escapeHtml, formatCurrency } from './templateHelpers.js';

/**
 * @typedef {Object} PaymentSuccessData
 * @property {string} name
 * @property {string} orderNumber
 * @property {number} amount - integer minor units
 * @property {string} currency
 */

/**
 * @param {PaymentSuccessData} data
 * @returns {{subject: string, html: string, text: string}}
 */
export function render(data) {
  assertRequiredFields(data, ['name', 'orderNumber', 'amount', 'currency'], 'payment_success');
  const name = escapeHtml(data.name);
  const orderNumber = escapeHtml(data.orderNumber);
  const formattedAmount = formatCurrency(data.amount, data.currency);

  return {
    subject: `Payment confirmed for order ${data.orderNumber}`,
    html: `<p>Hi ${name},</p><p>Your payment of ${escapeHtml(formattedAmount)} for order <strong>${orderNumber}</strong> was successful. Thank you for your order!</p>`,
    text: `Hi ${data.name},\n\nYour payment of ${formattedAmount} for order ${data.orderNumber} was successful. Thank you for your order!`,
  };
}

export default { render };
