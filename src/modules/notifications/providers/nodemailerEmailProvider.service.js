import nodemailer from 'nodemailer';

/**
 * nodemailerEmailProvider.service.js
 *
 * The current (only) implementation of the NotificationProvider
 * contract (notification.types.js) for the EMAIL channel. This is the
 * one file in the entire Notification Platform permitted to import
 * nodemailer directly — notification.service.js and everything above
 * it only ever calls the generic send({to, subject, html, text})
 * contract, never anything NodeMailer-specific. A future SendGrid, SES,
 * Mailgun, Resend, or Postmark provider would implement this exact same
 * contract and be swapped in with zero changes to business logic.
 *
 * TESTABILITY, matching the same injectable-dependency pattern already
 * used for the Mock Payment Gateway in Sprint 8: createNodemailerEmailProvider
 * takes an ALREADY-CONSTRUCTED transporter, rather than building one
 * from SMTP config internally. Real application wiring passes a real
 * SMTP transporter (via createSmtpTransportFromEnv, below); tests pass
 * a stub object with a sendMail() function, letting both success and
 * failure be simulated deterministically with zero network dependency
 * and zero real credentials required.
 *
 * send() never throws for a delivery failure — it returns
 * {success: false, error} as data, the same "outcome is data, not an
 * exception" principle already established for the Mock Payment
 * Gateway's confirmIntent().
 */

/**
 * Builds a real SMTP transporter from environment configuration. Only
 * meant to be called by real application bootstrap code — tests inject
 * their own stub transporter directly into createNodemailerEmailProvider
 * instead of calling this at all.
 */
export function createSmtpTransportFromEnv() {
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
}

/**
 * @param {{ sendMail: function(Object): Promise<Object> }} transporter - any object satisfying NodeMailer's sendMail shape
 * @returns {import('../notification.types.js').NotificationProvider}
 */
export function createNodemailerEmailProvider(transporter) {
  if (!transporter || typeof transporter.sendMail !== 'function') {
    throw new Error(
      'createNodemailerEmailProvider requires a transporter with a sendMail function.',
    );
  }

  /**
   * @param {{to: string, subject: string, html: string, text?: string}} params
   * @returns {Promise<{success: boolean, providerMessageId: string|null, error: string|null}>}
   */
  async function send({ to, subject, html, text }) {
    if (!to) {
      return { success: false, providerMessageId: null, error: 'Missing recipient (to).' };
    }

    try {
      const info = await transporter.sendMail({
        from: process.env.SMTP_FROM_ADDRESS || 'no-reply@ai-commerce-os.local',
        to,
        subject,
        html,
        text,
      });
      return { success: true, providerMessageId: info?.messageId || null, error: null };
    } catch (err) {
      return { success: false, providerMessageId: null, error: err.message };
    }
  }

  return { send };
}

export default createNodemailerEmailProvider;
