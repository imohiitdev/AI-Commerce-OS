import { assertRequiredFields, escapeHtml } from './templateHelpers.js';

/**
 * @typedef {Object} WelcomeEmailData
 * @property {string} name
 */

/**
 * @param {WelcomeEmailData} data
 * @returns {{subject: string, html: string, text: string}}
 */
export function render(data) {
  assertRequiredFields(data, ['name'], 'welcome_email');
  const name = escapeHtml(data.name);

  return {
    subject: 'Welcome to AI Commerce OS!',
    html: `<p>Hi ${name},</p><p>Welcome aboard — your account is ready to go. We're glad to have you.</p>`,
    text: `Hi ${data.name},\n\nWelcome aboard — your account is ready to go. We're glad to have you.`,
  };
}

export default { render };
