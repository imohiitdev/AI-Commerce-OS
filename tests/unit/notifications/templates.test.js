import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  assertRequiredFields,
  formatCurrency,
  escapeHtml,
} from '../../../src/modules/notifications/templates/templateHelpers.js';
import welcomeEmail from '../../../src/modules/notifications/templates/welcomeEmail.template.js';
import verifyEmail from '../../../src/modules/notifications/templates/verifyEmail.template.js';
import resetPassword from '../../../src/modules/notifications/templates/resetPassword.template.js';
import paymentSuccess from '../../../src/modules/notifications/templates/paymentSuccess.template.js';
import paymentFailed from '../../../src/modules/notifications/templates/paymentFailed.template.js';
import orderConfirmation from '../../../src/modules/notifications/templates/orderConfirmation.template.js';
import orderCancelled from '../../../src/modules/notifications/templates/orderCancelled.template.js';
import lowStockAlert from '../../../src/modules/notifications/templates/lowStockAlert.template.js';
import {
  TEMPLATE_REGISTRY,
  renderTemplate,
} from '../../../src/modules/notifications/templates/template.registry.js';
import { TEMPLATE_KEY } from '../../../src/modules/notifications/notification.types.js';

/**
 * templates.test.js
 *
 * Formal, permanent test suite for Feature 4: shared helpers, every
 * individual template's validation and rendering, and the registry
 * tying them all to TEMPLATE_KEY.
 */

describe('templateHelpers', () => {
  it('assertRequiredFields passes when all fields are present', () => {
    assert.doesNotThrow(() => assertRequiredFields({ a: 1, b: 2 }, ['a', 'b'], 'test'));
  });

  it('assertRequiredFields throws listing every missing field', () => {
    assert.throws(
      () => assertRequiredFields({ a: 1 }, ['a', 'b', 'c'], 'test'),
      /test template is missing required field\(s\): b, c/,
    );
  });

  it('assertRequiredFields treats null the same as missing', () => {
    assert.throws(() => assertRequiredFields({ a: null }, ['a'], 'test'), /missing required/);
  });

  it('formatCurrency converts integer minor units to a readable string', () => {
    assert.equal(formatCurrency(1999, 'USD'), '$19.99');
    assert.equal(formatCurrency(0, 'USD'), '$0.00');
  });

  it('escapeHtml escapes every dangerous character', () => {
    assert.equal(
      escapeHtml(`<script>alert('x')</script> & "quotes"`),
      '&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt; &amp; &quot;quotes&quot;',
    );
  });
});

describe('welcomeEmail template', () => {
  it('renders with valid data', () => {
    const result = welcomeEmail.render({ name: 'Ada' });
    assert.match(result.subject, /Welcome/);
    assert.match(result.html, /Ada/);
    assert.match(result.text, /Ada/);
  });

  it('throws on missing required field', () => {
    assert.throws(() => welcomeEmail.render({}), /missing required field/);
  });

  it('escapes a malicious name rather than injecting it raw', () => {
    const result = welcomeEmail.render({ name: '<script>alert(1)</script>' });
    assert.ok(!result.html.includes('<script>'));
    assert.match(result.html, /&lt;script&gt;/);
  });
});

describe('verifyEmail template', () => {
  it('renders with valid data, including the verification link', () => {
    const result = verifyEmail.render({ name: 'Ada', verificationUrl: 'https://x.com/verify/abc' });
    assert.match(result.html, /https:\/\/x\.com\/verify\/abc/);
    assert.match(result.subject, /Verify/);
  });

  it('throws on missing verificationUrl', () => {
    assert.throws(() => verifyEmail.render({ name: 'Ada' }), /verificationUrl/);
  });
});

describe('resetPassword template', () => {
  it('renders with valid data', () => {
    const result = resetPassword.render({ name: 'Ada', resetUrl: 'https://x.com/reset/abc' });
    assert.match(result.html, /https:\/\/x\.com\/reset\/abc/);
    assert.match(result.subject, /Reset/);
  });

  it('throws on missing resetUrl', () => {
    assert.throws(() => resetPassword.render({ name: 'Ada' }), /resetUrl/);
  });
});

describe('paymentSuccess template', () => {
  it('renders with the correctly formatted amount', () => {
    const result = paymentSuccess.render({
      name: 'Ada',
      orderNumber: 'ORD-1',
      amount: 7500,
      currency: 'USD',
    });
    assert.match(result.html, /\$75\.00/);
    assert.match(result.subject, /ORD-1/);
  });

  it('throws on missing amount', () => {
    assert.throws(
      () => paymentSuccess.render({ name: 'Ada', orderNumber: 'ORD-1', currency: 'USD' }),
      /amount/,
    );
  });
});

describe('paymentFailed template', () => {
  it('renders with the failure reason included', () => {
    const result = paymentFailed.render({
      name: 'Ada',
      orderNumber: 'ORD-2',
      reason: 'card_declined',
    });
    assert.match(result.html, /card_declined/);
    assert.match(result.subject, /ORD-2/);
  });

  it('throws on missing reason', () => {
    assert.throws(() => paymentFailed.render({ name: 'Ada', orderNumber: 'ORD-2' }), /reason/);
  });
});

describe('orderConfirmation template', () => {
  const validData = {
    name: 'Ada',
    orderNumber: 'ORD-3',
    items: [
      { name: 'Widget', quantity: 2, priceSnapshot: 1000 },
      { name: 'Gadget', quantity: 1, priceSnapshot: 2500 },
    ],
    totalAmount: 4500,
    currency: 'USD',
  };

  it('renders with every item listed and the correct total', () => {
    const result = orderConfirmation.render(validData);
    assert.match(result.html, /Widget/);
    assert.match(result.html, /Gadget/);
    assert.match(result.html, /\$45\.00/);
  });

  it('throws on an empty items array', () => {
    assert.throws(
      () => orderConfirmation.render({ ...validData, items: [] }),
      /non-empty items array/,
    );
  });

  it('throws on a missing items array entirely', () => {
    // eslint-disable-next-line no-unused-vars -- destructuring to exclude `items` is intentional here
    const { items, ...withoutItems } = validData;
    assert.throws(() => orderConfirmation.render(withoutItems), /missing required field/);
  });
});

describe('lowStockAlert template', () => {
  it('renders correctly and has no customer-facing name field', () => {
    const result = lowStockAlert.render({
      productName: 'Widget',
      sku: 'WID-1',
      availableQuantity: 3,
      threshold: 5,
    });
    assert.match(result.subject, /Widget/);
    assert.match(result.html, /WID-1/);
    assert.match(result.html, /3/);
  });

  it('throws on missing sku', () => {
    assert.throws(
      () => lowStockAlert.render({ productName: 'Widget', availableQuantity: 3, threshold: 5 }),
      /sku/,
    );
  });
});

describe('orderCancelled template', () => {
  it('renders correctly with a reason provided', () => {
    const result = orderCancelled.render({
      name: 'Ada',
      orderNumber: 'ORD-4',
      reason: 'Cancelled by admin',
    });
    assert.match(result.subject, /ORD-4/);
    assert.match(result.html, /Cancelled by admin/);
  });

  it('renders correctly with no reason provided at all', () => {
    const result = orderCancelled.render({ name: 'Ada', orderNumber: 'ORD-5' });
    assert.match(result.html, /has been cancelled/);
    assert.ok(!result.html.includes('undefined'));
  });

  it('throws on missing orderNumber', () => {
    assert.throws(() => orderCancelled.render({ name: 'Ada' }), /orderNumber/);
  });
});

describe('template.registry', () => {
  it('registers all 8 in-scope templates', () => {
    assert.equal(Object.keys(TEMPLATE_REGISTRY).length, 8);
  });

  it('renderTemplate correctly dispatches to the right template', () => {
    const result = renderTemplate(TEMPLATE_KEY.WELCOME_EMAIL, { name: 'Ada' });
    assert.match(result.subject, /Welcome/);
  });

  it('renderTemplate throws clearly for an unregistered key', () => {
    assert.throws(() => renderTemplate('not_a_real_template', {}), /No template registered/);
  });

  it('renderTemplate still enforces the underlying templates own validation', () => {
    assert.throws(() => renderTemplate(TEMPLATE_KEY.WELCOME_EMAIL, {}), /missing required field/);
  });
});
