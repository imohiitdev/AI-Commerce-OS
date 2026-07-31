import mongoose from 'mongoose';
import { PAYMENT_STATUS, GATEWAY_PROVIDER } from './payment.types.js';

/**
 * payment.model.js
 *
 * This record IS the "Payment Intent" — one document tracks a single
 * payment attempt from creation through its terminal outcome. A retry
 * after failure creates a NEW document (per payment.types.js's design
 * note), never mutates a failed one back to pending.
 *
 * IDEMPOTENCY: `idempotencyKey` is unique — if the same logical request
 * is retried (e.g. a client network retry), the service layer will find
 * the existing record by this key rather than creating a duplicate.
 *
 * FINANCIAL-INTEGRITY SAFEGUARD, added proactively at the schema level:
 * a partial unique index on `orderId`, scoped to status=succeeded,
 * makes it structurally impossible for an order to ever have more than
 * one successful payment — enforced by MongoDB itself, not just
 * application logic. Multiple non-succeeded attempts (retries) for the
 * same order remain fully allowed.
 */

const paymentSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    idempotencyKey: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    provider: {
      type: String,
      enum: Object.values(GATEWAY_PROVIDER),
      required: true,
      default: GATEWAY_PROVIDER.MOCK,
    },
    gatewayReference: {
      type: String,
      default: null,
      trim: true,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'amount must be a whole number (minor units).',
      },
    },
    currency: {
      type: String,
      required: true,
      default: 'USD',
      uppercase: true,
      trim: true,
      minlength: 3,
      maxlength: 3,
    },
    status: {
      type: String,
      enum: Object.values(PAYMENT_STATUS),
      default: PAYMENT_STATUS.PENDING,
    },
    failureReason: {
      type: String,
      default: null,
      trim: true,
    },
  },
  {
    timestamps: true,
  },
);

// unique: true on idempotencyKey above already creates that index.
// General lookup for "all payment attempts on this order" — a compound
// key (not a bare {orderId:1}) so it also supports "most recent first"
// and, just as importantly, has a genuinely different key shape from
// the partial unique index below. A partial index only contains entries
// for documents matching its filter (MongoDB does not use it to serve
// queries outside that filter), so these two indexes are NOT redundant
// despite both involving orderId — but sharing the exact same bare key
// pattern still trips Mongoose's duplicate-index warning as a false
// positive, so the shapes are kept distinct here to avoid that noise
// entirely rather than needing to explain away a warning every time.
paymentSchema.index({ orderId: 1, createdAt: -1 });
paymentSchema.index({ userId: 1, createdAt: -1 }); // payment history, most recent first
paymentSchema.index({ status: 1 }); // admin/monitoring queries

// Financial-integrity safeguard: at most one SUCCEEDED payment per
// order, enforced by the database itself via a partial unique index.
paymentSchema.index(
  { orderId: 1 },
  { unique: true, partialFilterExpression: { status: PAYMENT_STATUS.SUCCEEDED } },
);

export const Payment = mongoose.model('Payment', paymentSchema);

export default Payment;
