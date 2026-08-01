import { TEMPLATE_KEY } from '../notification.types.js';
import welcomeEmail from './welcomeEmail.template.js';
import verifyEmail from './verifyEmail.template.js';
import resetPassword from './resetPassword.template.js';
import paymentSuccess from './paymentSuccess.template.js';
import paymentFailed from './paymentFailed.template.js';
import orderConfirmation from './orderConfirmation.template.js';
import orderCancelled from './orderCancelled.template.js';
import lowStockAlert from './lowStockAlert.template.js';

/**
 * template.registry.js
 *
 * Maps every TEMPLATE_KEY to its corresponding render function, so
 * notification.service.js (Feature 5) can look up and call the right
 * template without importing each individual template file itself —
 * the registry is the single place that knows the full set.
 *
 * Adding a new template later means creating its file and adding one
 * line here — no changes to any other Notification file.
 */

export const TEMPLATE_REGISTRY = Object.freeze({
  [TEMPLATE_KEY.WELCOME_EMAIL]: welcomeEmail,
  [TEMPLATE_KEY.VERIFY_EMAIL]: verifyEmail,
  [TEMPLATE_KEY.RESET_PASSWORD]: resetPassword,
  [TEMPLATE_KEY.PAYMENT_SUCCESS]: paymentSuccess,
  [TEMPLATE_KEY.PAYMENT_FAILED]: paymentFailed,
  [TEMPLATE_KEY.ORDER_CONFIRMATION]: orderConfirmation,
  [TEMPLATE_KEY.ORDER_CANCELLED]: orderCancelled,
  [TEMPLATE_KEY.LOW_STOCK_ALERT]: lowStockAlert,
});

/**
 * @param {string} templateKey - one of TEMPLATE_KEY
 * @param {Object} data
 * @returns {{subject: string, html: string, text: string}}
 * @throws {Error} if templateKey is not registered, or if the
 *   template's own required-field validation fails
 */
export function renderTemplate(templateKey, data) {
  const template = TEMPLATE_REGISTRY[templateKey];
  if (!template) {
    throw new Error(`No template registered for key "${templateKey}".`);
  }
  return template.render(data);
}

export default {
  TEMPLATE_REGISTRY,
  renderTemplate,
};
