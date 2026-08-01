import mongoose from 'mongoose';
import { NOTIFICATION_CHANNEL, NOTIFICATION_STATUS, TEMPLATE_KEY } from './notification.types.js';

/**
 * notification.model.js
 *
 * One document per logical notification — NOT an append-only audit
 * trail like StockAdjustment/PaymentAudit. `deliveryAttempt` increments
 * in place as retries occur; `status`/`error` always reflect the
 * latest outcome. This matches the sprint's own field list, where
 * deliveryAttempt is a counter on one record, not a new row per try.
 *
 * `channel` and `providerName` are tracked as separate fields — see
 * this feature's file-level note: a channel (email) can have multiple
 * possible providers (NodeMailer today, SendGrid tomorrow), so
 * collapsing both into one field would lose real information.
 *
 * `userId` is optional (nullable) — every currently in-scope event
 * involves a real registered user, but keeping this nullable avoids a
 * schema change if a future notification (e.g. an outbound webhook to
 * an external system) isn't tied to one.
 */

const notificationSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    recipient: {
      type: String,
      required: true,
      trim: true,
    },
    channel: {
      type: String,
      enum: Object.values(NOTIFICATION_CHANNEL),
      required: true,
    },
    providerName: {
      type: String,
      required: true,
      trim: true,
    },
    templateKey: {
      type: String,
      enum: Object.values(TEMPLATE_KEY),
      required: true,
    },
    status: {
      type: String,
      enum: Object.values(NOTIFICATION_STATUS),
      default: NOTIFICATION_STATUS.PENDING,
    },
    error: {
      type: String,
      default: null,
      trim: true,
    },
    deliveryAttempt: {
      type: Number,
      default: 0,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'deliveryAttempt must be a whole number.',
      },
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },
  },
  {
    timestamps: true,
  },
);

notificationSchema.index({ userId: 1, createdAt: -1 });
notificationSchema.index({ status: 1, createdAt: -1 });
notificationSchema.index({ channel: 1 });

export const Notification = mongoose.model('Notification', notificationSchema);

export default Notification;
