import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  createNodemailerEmailProvider,
  createSmtpTransportFromEnv,
} from '../../../src/modules/notifications/providers/nodemailerEmailProvider.service.js';

/**
 * nodemailerEmailProvider.test.js
 *
 * Formal, permanent test suite for Feature 3: the NodeMailer email
 * provider. Uses a stub transporter (matching NodeMailer's sendMail
 * shape) throughout — no real network connection or credentials are
 * ever required, matching the same testability approach already
 * proven for the Mock Payment Gateway in Sprint 8.
 */

describe('createNodemailerEmailProvider', () => {
  it('throws if constructed without a valid transporter', () => {
    assert.throws(() => createNodemailerEmailProvider(), /sendMail function/);
    assert.throws(() => createNodemailerEmailProvider({}), /sendMail function/);
    assert.throws(
      () => createNodemailerEmailProvider({ sendMail: 'not-a-function' }),
      /sendMail function/,
    );
  });

  it('sends successfully and maps the result to the shared contract shape', async () => {
    let capturedMailOptions = null;
    const stubTransporter = {
      sendMail: async (mailOptions) => {
        capturedMailOptions = mailOptions;
        return { messageId: 'stub-message-id-123' };
      },
    };
    const provider = createNodemailerEmailProvider(stubTransporter);

    const result = await provider.send({
      to: 'customer@example.com',
      subject: 'Welcome!',
      html: '<p>Hello</p>',
      text: 'Hello',
    });

    assert.deepEqual(result, {
      success: true,
      providerMessageId: 'stub-message-id-123',
      error: null,
    });
    assert.equal(capturedMailOptions.to, 'customer@example.com');
    assert.equal(capturedMailOptions.subject, 'Welcome!');
    assert.equal(capturedMailOptions.html, '<p>Hello</p>');
    assert.equal(capturedMailOptions.text, 'Hello');
    assert.ok(capturedMailOptions.from, 'a from address must always be set');
  });

  it('never throws on delivery failure — returns success: false as data instead', async () => {
    const stubTransporter = {
      sendMail: async () => {
        throw new Error('smtp connection refused');
      },
    };
    const provider = createNodemailerEmailProvider(stubTransporter);

    const result = await provider.send({
      to: 'customer@example.com',
      subject: 'Test',
      html: '<p>Test</p>',
    });

    assert.deepEqual(result, {
      success: false,
      providerMessageId: null,
      error: 'smtp connection refused',
    });
  });

  it('rejects a missing recipient without even calling the transporter', async () => {
    let transporterCalled = false;
    const stubTransporter = {
      sendMail: async () => {
        transporterCalled = true;
        return { messageId: 'should-not-happen' };
      },
    };
    const provider = createNodemailerEmailProvider(stubTransporter);

    const result = await provider.send({ to: '', subject: 'Test', html: '<p>Test</p>' });

    assert.equal(result.success, false);
    assert.match(result.error, /Missing recipient/);
    assert.equal(transporterCalled, false);
  });

  it('handles a transporter that returns no messageId gracefully', async () => {
    const stubTransporter = {
      sendMail: async () => ({}),
    };
    const provider = createNodemailerEmailProvider(stubTransporter);

    const result = await provider.send({
      to: 'customer@example.com',
      subject: 'Test',
      html: '<p>Test</p>',
    });

    assert.equal(result.success, true);
    assert.equal(result.providerMessageId, null);
  });
});

describe('createSmtpTransportFromEnv', () => {
  it('constructs a real NodeMailer transporter object without connecting', () => {
    const transporter = createSmtpTransportFromEnv();
    assert.equal(typeof transporter.sendMail, 'function');
  });
});
