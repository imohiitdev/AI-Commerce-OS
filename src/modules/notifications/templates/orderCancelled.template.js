import { assertRequiredFields, escapeHtml } from './templateHelpers.js';

/**
 * Flagged addition (see notification.types.js's TEMPLATE_KEY comment):
 * covers order cancellation for ANY reason, not just a failed payment
 * — an admin can cancel an order directly, independent of payment
 * outcome, so this template's copy deliberately does not assume a
 * payment-related cause.
 *
 * @typedef {Object} OrderCancelledData
 * @property {string} name
 * @property {string} orderNumber
 * @property {string} [reason] - optional; omitted entirely from the copy if not provided
 */

/**
 * @param {OrderCancelledData} data
 * @returns {{subject: string, html: string, text: string}}
 */
export function render(data) {
  assertRequiredFields(data, ['name', 'orderNumber'], 'order_cancelled');
  const name = escapeHtml(data.name);
  const orderNumber = escapeHtml(data.orderNumber);
  const reasonHtml = data.reason ? ` (${escapeHtml(data.reason)})` : '';
  const reasonText = data.reason ? ` (${data.reason})` : '';

  return {
    subject: `Order ${data.orderNumber} has been cancelled`,
    html: `<p>Hi ${name},</p><p>Your order <strong>${orderNumber}</strong> has been cancelled${reasonHtml}. If you have any questions, please reach out to support.</p>`,
    text: `Hi ${data.name},\n\nYour order ${data.orderNumber} has been cancelled${reasonText}. If you have any questions, please reach out to support.`,
  };
}

export default { render };
