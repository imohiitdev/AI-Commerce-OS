import {
  findByIdempotencyKey,
  createPayment as repoCreatePayment,
  findById as repoFindById,
  findByOrderId,
  updatePayment,
  listForUser,
  createAuditRecord,
  listAuditForPayment,
} from './payment.repository.js';
import { mockPaymentGateway } from './mockPaymentGateway.service.js';
import {
  toPaymentDto,
  toPaymentAuditDto,
  PAYMENT_STATUS,
  GATEWAY_PROVIDER,
  PAYMENT_AUDIT_ACTION,
  ORDER_STATUS_FOR_PAYMENT_OUTCOME,
  isValidPaymentStatusTransition,
} from './payment.types.js';
import { getOrderByIdAdmin, updateOrderStatus } from '../orders/order.service.js';
import { getInventoryForProduct, adjustStock } from '../inventory/inventory.service.js';
import { STOCK_ADJUSTMENT_REASON } from '../inventory/inventory.types.js';
import { ORDER_STATUS } from '../orders/order.types.js';
import { getProfile } from '../users/users.service.js';
import { eventBus } from '../../events/eventBus.service.js';
import { DOMAIN_EVENTS } from '../../events/eventBus.types.js';
import { ApiError, NotFoundError } from '../../utils/ApiError.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { logger } from '../../config/logger.js';

/**
 * payment.service.js — orchestration for the Payments module. Calls
 * INTO Orders' and Inventory's service layers only, never their
 * repositories. This is the file that reconciles the tension flagged
 * at the start of Sprint 7 (see payment.types.js for the full note).
 */

function findMatchingInventoryRecord(inventoryRecords, variantId) {
  return inventoryRecords.find((inv) => (inv.variantId || null) === (variantId || null)) || null;
}

/**
 * Best-effort restoration of every item's inventory for a
 * failed-payment order. Each item is attempted independently — one
 * failure doesn't stop the others from being restored. Any failure is
 * logged loudly (never silently lost), matching the same known
 * limitation already documented for order.service.js's own rollback:
 * this is a compensating action, not a real multi-document transaction.
 */
async function restoreInventoryForOrder(order) {
  for (const item of order.items) {
    try {
      // eslint-disable-next-line no-await-in-loop -- each item must be attempted independently, not batched
      const inventoryRecords = await getInventoryForProduct(item.productId);
      const matching = findMatchingInventoryRecord(inventoryRecords, item.variantId);
      if (!matching) {
        logger.error(
          'Cannot restore inventory after payment failure: no matching inventory record',
          {
            orderId: order.id,
            productId: item.productId,
            variantId: item.variantId,
          },
        );
        continue;
      }
      // eslint-disable-next-line no-await-in-loop
      await adjustStock(matching.id, {
        delta: item.quantity,
        reason: STOCK_ADJUSTMENT_REASON.CORRECTION,
      });
    } catch (err) {
      logger.error('Failed to restore inventory after payment failure', {
        orderId: order.id,
        productId: item.productId,
        variantId: item.variantId,
        error: err.message,
      });
    }
  }
}

async function transitionPayment(paymentDoc, newStatus, extraUpdates = {}) {
  if (!isValidPaymentStatusTransition(paymentDoc.status, newStatus)) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      ERROR_CODES.INVALID_STATE_TRANSITION,
      `Cannot transition payment from "${paymentDoc.status}" to "${newStatus}".`,
    );
  }
  return updatePayment(paymentDoc._id, { status: newStatus, ...extraUpdates });
}

/**
 * Creates a payment intent for an order. Idempotent: if this exact
 * idempotencyKey was already used, returns the EXISTING record rather
 * than creating a duplicate.
 */
export async function createPaymentIntent(userId, orderId, idempotencyKey) {
  const existing = await findByIdempotencyKey(idempotencyKey);
  if (existing) {
    // CRITICAL: idempotencyKey has a GLOBAL unique index, not one scoped
    // per user — a colliding key (client bug, coincidence, or deliberate
    // probing) must never let a caller see another user's payment
    // details. Ownership is verified before this is treated as a
    // legitimate idempotent replay.
    if (existing.userId.toString() !== userId) {
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        ERROR_CODES.VALIDATION_ERROR,
        'This idempotency key is already in use.',
      );
    }
    await createAuditRecord({
      paymentId: existing._id,
      orderId: existing.orderId,
      action: PAYMENT_AUDIT_ACTION.DUPLICATE_REQUEST_IGNORED,
      detail: { idempotencyKey },
    });
    return toPaymentDto(existing);
  }

  const order = await getOrderByIdAdmin(orderId);
  if (order.userId !== userId) {
    throw new NotFoundError('Order not found.');
  }
  if (order.status !== ORDER_STATUS.PENDING) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      ERROR_CODES.VALIDATION_ERROR,
      `Cannot create a payment for an order with status "${order.status}".`,
    );
  }

  const existingPayments = await findByOrderId(orderId);
  if (existingPayments.some((p) => p.status === PAYMENT_STATUS.SUCCEEDED)) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      ERROR_CODES.VALIDATION_ERROR,
      'This order has already been paid.',
    );
  }

  const { gatewayReference, clientSecret } = await mockPaymentGateway.createIntent({
    amount: order.totalAmount,
    currency: order.currency,
    metadata: { orderId },
  });

  const payment = await repoCreatePayment({
    orderId,
    userId,
    idempotencyKey,
    provider: GATEWAY_PROVIDER.MOCK,
    gatewayReference,
    amount: order.totalAmount,
    currency: order.currency,
  });

  await createAuditRecord({
    paymentId: payment._id,
    orderId,
    action: PAYMENT_AUDIT_ACTION.INTENT_CREATED,
    detail: { gatewayReference },
  });

  return { ...toPaymentDto(payment), clientSecret };
}

/**
 * Confirms a payment against the gateway. Idempotent: a payment
 * already in a terminal (or in-flight) state returns its current
 * state immediately, with NO further processing — critical so a
 * retried confirm call can never double-apply an order update or a
 * duplicate inventory restoration.
 */
export async function confirmPayment(userId, paymentId) {
  const payment = await repoFindById(paymentId);
  if (!payment || payment.userId.toString() !== userId) {
    throw new NotFoundError('Payment not found.');
  }

  if (payment.status !== PAYMENT_STATUS.PENDING) {
    return toPaymentDto(payment);
  }

  const processing = await transitionPayment(payment, PAYMENT_STATUS.PROCESSING);
  await createAuditRecord({
    paymentId: payment._id,
    orderId: payment.orderId,
    action: PAYMENT_AUDIT_ACTION.GATEWAY_CONFIRMATION_ATTEMPTED,
  });

  const gatewayResult = await mockPaymentGateway.confirmIntent(payment.gatewayReference);

  if (gatewayResult.status === PAYMENT_STATUS.SUCCEEDED) {
    const succeeded = await transitionPayment(processing, PAYMENT_STATUS.SUCCEEDED);
    await createAuditRecord({
      paymentId: payment._id,
      orderId: payment.orderId,
      action: PAYMENT_AUDIT_ACTION.GATEWAY_SUCCEEDED,
      detail: { gatewayReference: payment.gatewayReference },
    });

    const newOrderStatus = ORDER_STATUS_FOR_PAYMENT_OUTCOME[PAYMENT_STATUS.SUCCEEDED];
    await updateOrderStatus(payment.orderId.toString(), newOrderStatus);
    await createAuditRecord({
      paymentId: payment._id,
      orderId: payment.orderId,
      action: PAYMENT_AUDIT_ACTION.ORDER_UPDATED,
      detail: { newOrderStatus },
    });

    // Additive only — see auth.service.js's register() for the same
    // pattern. Both lookups (order, profile) are wrapped together so a
    // failure gathering notification data can never affect a payment
    // that has already succeeded.
    Promise.all([getOrderByIdAdmin(payment.orderId.toString()), getProfile(userId)])
      .then(([orderForNotify, profile]) =>
        eventBus.publish(DOMAIN_EVENTS.PAYMENT_SUCCEEDED, {
          userId,
          paymentId: payment._id.toString(),
          email: profile.email,
          name: profile.name,
          orderNumber: orderForNotify.orderNumber,
          amount: succeeded.amount,
          currency: succeeded.currency,
        }),
      )
      .catch(() => {});

    return toPaymentDto(succeeded);
  }

  const failed = await transitionPayment(processing, PAYMENT_STATUS.FAILED, {
    failureReason: gatewayResult.failureReason,
  });
  await createAuditRecord({
    paymentId: payment._id,
    orderId: payment.orderId,
    action: PAYMENT_AUDIT_ACTION.GATEWAY_FAILED,
    detail: { failureReason: gatewayResult.failureReason },
  });

  const newOrderStatus = ORDER_STATUS_FOR_PAYMENT_OUTCOME[PAYMENT_STATUS.FAILED];
  await updateOrderStatus(payment.orderId.toString(), newOrderStatus);
  await createAuditRecord({
    paymentId: payment._id,
    orderId: payment.orderId,
    action: PAYMENT_AUDIT_ACTION.ORDER_UPDATED,
    detail: { newOrderStatus },
  });

  const order = await getOrderByIdAdmin(payment.orderId.toString());
  await restoreInventoryForOrder(order);

  // Additive only — see auth.service.js's register() for the same
  // pattern. Reuses the `order` already fetched above rather than a
  // second lookup.
  getProfile(userId)
    .then((profile) =>
      eventBus.publish(DOMAIN_EVENTS.PAYMENT_FAILED, {
        userId,
        paymentId: payment._id.toString(),
        email: profile.email,
        name: profile.name,
        orderNumber: order.orderNumber,
        reason: gatewayResult.failureReason,
      }),
    )
    .catch(() => {});

  return toPaymentDto(failed);
}

export async function getPaymentHistory(userId, { limit, cursor } = {}) {
  const { items, nextCursor } = await listForUser(userId, { limit, cursor });
  return { payments: items.map(toPaymentDto), nextCursor };
}

export async function getPaymentAuditTrail(userId, paymentId) {
  const payment = await repoFindById(paymentId);
  if (!payment || payment.userId.toString() !== userId) {
    throw new NotFoundError('Payment not found.');
  }
  const records = await listAuditForPayment(paymentId);
  return records.map(toPaymentAuditDto);
}

export default {
  createPaymentIntent,
  confirmPayment,
  getPaymentHistory,
  getPaymentAuditTrail,
};
