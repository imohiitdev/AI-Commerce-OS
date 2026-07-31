import mongoose from 'mongoose';
import { PAYMENT_AUDIT_ACTION } from './payment.types.js';

/**
 * paymentAudit.model.js
 *
 * The audit trail this sprint's architecture rule requires: every
 * meaningful payment lifecycle event creates one of these. Deliberately
 * APPEND-ONLY — `updatedAt` is disabled entirely (not just unused),
 * mirroring the exact pattern already proven for StockAdjustment in
 * Sprint 5, so the schema itself makes no claim that this record could
 * legitimately change after creation.
 *
 * `orderId` is denormalized from Payment rather than requiring a join
 * on every query — "all audit events for this order" is a real,
 * expected support/admin query pattern worth optimizing for directly,
 * same reasoning already used for StockAdjustment.productId.
 *
 * `actorUserId` is a soft Mongoose `ref` to 'User' — the same pattern
 * already used by StockAdjustment.actorUserId, session.model.js, and
 * userProfile.model.js. This involves no import of any Auth file and
 * creates no module-boundary violation.
 */

const paymentAuditSchema = new mongoose.Schema(
  {
    paymentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Payment',
      required: true,
    },
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      required: true,
    },
    action: {
      type: String,
      enum: Object.values(PAYMENT_AUDIT_ACTION),
      required: true,
    },
    detail: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },
    actorUserId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  },
);

paymentAuditSchema.index({ paymentId: 1, createdAt: -1 });
paymentAuditSchema.index({ orderId: 1, createdAt: -1 });

export const PaymentAudit = mongoose.model('PaymentAudit', paymentAuditSchema);

export default PaymentAudit;
