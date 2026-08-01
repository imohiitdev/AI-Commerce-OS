import { assertRequiredFields, escapeHtml } from './templateHelpers.js';

/**
 * @typedef {Object} ResetPasswordData
 * @property {string} name
 * @property {string} resetUrl
 */

/**
 * @param {ResetPasswordData} data
 * @returns {{subject: string, html: string, text: string}}
 */
export function render(data) {
  assertRequiredFields(data, ['name', 'resetUrl'], 'reset_password');
  const name = escapeHtml(data.name);
  const url = escapeHtml(data.resetUrl);

  return {
    subject: 'Reset your password',
    html: `<p>Hi ${name},</p><p>We received a request to reset your password. Click the link below to choose a new one:</p><p><a href="${url}">Reset my password</a></p><p>This link will expire soon. If you didn't request this, you can safely ignore this message.</p>`,
    text: `Hi ${data.name},\n\nWe received a request to reset your password. Visit this link to choose a new one:\n${data.resetUrl}\n\nThis link will expire soon. If you didn't request this, you can safely ignore this message.`,
  };
}

export default { render };
