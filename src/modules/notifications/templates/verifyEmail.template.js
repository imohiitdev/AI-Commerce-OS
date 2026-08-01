import { assertRequiredFields, escapeHtml } from './templateHelpers.js';

/**
 * @typedef {Object} VerifyEmailData
 * @property {string} name
 * @property {string} verificationUrl
 */

/**
 * @param {VerifyEmailData} data
 * @returns {{subject: string, html: string, text: string}}
 */
export function render(data) {
  assertRequiredFields(data, ['name', 'verificationUrl'], 'verify_email');
  const name = escapeHtml(data.name);
  const url = escapeHtml(data.verificationUrl);

  return {
    subject: 'Verify your email address',
    html: `<p>Hi ${name},</p><p>Please confirm your email address by clicking the link below:</p><p><a href="${url}">Verify my email</a></p><p>If you didn't create an account, you can safely ignore this message.</p>`,
    text: `Hi ${data.name},\n\nPlease confirm your email address by visiting this link:\n${data.verificationUrl}\n\nIf you didn't create an account, you can safely ignore this message.`,
  };
}

export default { render };
