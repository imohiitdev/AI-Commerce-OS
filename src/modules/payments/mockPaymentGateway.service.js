import crypto from 'crypto';
import { PAYMENT_STATUS } from './payment.types.js';

/**
 * mockPaymentGateway.service.js
 *
 * The first implementation of the PaymentGateway contract defined in
 * payment.types.js. payment.service.js calls ONLY createIntent and
 * confirmIntent — never anything mock-specific — which is exactly what
 * makes swapping in a real Stripe/Razorpay/PayPal adapter later a
 * zero-business-logic-change operation.
 *
 * TESTABILITY, WITHOUT LEAKING INTO THE SHARED CONTRACT: a real
 * gateway's outcome is unpredictable and provider-specific; the shared
 * contract intentionally has no "force an outcome" parameter, since a
 * real adapter would have no such concept. This mock accepts an
 * OPTIONAL metadata.forceOutcome hint at createIntent time only,
 * remembers it internally (keyed by the reference it generates), and
 * consults that internal memory when confirmIntent is later called
 * with just the reference — exactly matching the contract's real,
 * single-argument confirmIntent signature. The hint is consumed
 * (deleted) on first confirmation, matching how a real gateway
 * wouldn't remember a one-time confirmation outcome indefinitely.
 *
 * MOCK-ONLY LIMITATION, flagged rather than hidden: `pendingOutcomes`
 * is in-memory and module-scoped — it does not persist across restarts
 * and would not be shared across multiple server processes. Acceptable
 * for a mock/testing tool; a real gateway has no equivalent concern
 * since it doesn't need this hook at all.
 */

const pendingOutcomes = new Map();

function generateReference() {
  return `mock_pi_${crypto.randomBytes(12).toString('hex')}`;
}

function generateClientSecret(reference) {
  return `${reference}_secret_${crypto.randomBytes(8).toString('hex')}`;
}

/**
 * @param {{amount: number, currency: string, metadata?: Object}} params
 * @returns {Promise<{gatewayReference: string, clientSecret: string}>}
 */
async function createIntent({ amount, currency, metadata = {} }) {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new Error('Mock gateway received an invalid amount — expected a non-negative integer.');
  }
  if (!currency || typeof currency !== 'string') {
    throw new Error('Mock gateway requires a currency.');
  }

  const gatewayReference = generateReference();
  const clientSecret = generateClientSecret(gatewayReference);

  if (metadata.forceOutcome === PAYMENT_STATUS.FAILED) {
    pendingOutcomes.set(gatewayReference, PAYMENT_STATUS.FAILED);
  }

  return { gatewayReference, clientSecret };
}

/**
 * @param {string} gatewayReference
 * @returns {Promise<{status: string, failureReason: string|null}>}
 */
async function confirmIntent(gatewayReference) {
  if (!gatewayReference || !gatewayReference.startsWith('mock_pi_')) {
    return { status: PAYMENT_STATUS.FAILED, failureReason: 'invalid_gateway_reference' };
  }

  const forced = pendingOutcomes.get(gatewayReference);
  pendingOutcomes.delete(gatewayReference);

  if (forced === PAYMENT_STATUS.FAILED) {
    return { status: PAYMENT_STATUS.FAILED, failureReason: 'simulated_decline' };
  }

  return { status: PAYMENT_STATUS.SUCCEEDED, failureReason: null };
}

export const mockPaymentGateway = {
  createIntent,
  confirmIntent,
};

export default mockPaymentGateway;
