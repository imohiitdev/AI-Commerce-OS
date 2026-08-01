import { getCart, clearCart as clearCustomerCart } from '../cart/cart.service.js';
import { getInventoryForProduct, adjustStock } from '../inventory/inventory.service.js';
import { STOCK_ADJUSTMENT_REASON } from '../inventory/inventory.types.js';
import { generateOrderNumber } from './order-number.service.js';
import {
  createOrder as repoCreateOrder,
  findById as repoFindById,
  findByOrderNumberForUser,
  updateStatus as repoUpdateStatus,
  listForUser,
  listForAdmin,
} from './order.repository.js';
import { toOrderDto, toAddressSnapshot, isValidStatusTransition } from './order.types.js';
import { ApiError, NotFoundError } from '../../utils/ApiError.js';
import { ERROR_CODES } from '../../constants/errorCodes.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { logger } from '../../config/logger.js';
import { getProfile } from '../users/users.service.js';
import { eventBus } from '../../events/eventBus.service.js';
import { DOMAIN_EVENTS } from '../../events/eventBus.types.js';

/**
 * order.service.js
 *
 * FLAGGED ARCHITECTURAL NOTE (raised at the start of this sprint):
 * orders are created directly from checkout with PENDING status, and
 * inventory is deducted immediately — NOT gated behind payment
 * confirmation, since Payments doesn't exist yet. A deliberate,
 * temporary deviation from this project's otherwise strict "no order
 * without confirmed payment" principle, to be reconciled in Sprint 8.
 *
 * Depends on Cart (Sprint 6) and Inventory (Sprint 5) via their
 * SERVICE layers only. `shippingAddress`/`billingAddress` are accepted
 * as full address objects directly in the request (per this module's
 * actual, tested validators), NOT as references to saved User
 * addresses — billingAddress defaults to shippingAddress if omitted.
 *
 * Small deliberate duplication, flagged rather than hidden: the
 * "match an inventory record to a product+variant" helper below
 * duplicates a few lines already private inside Cart's calculation
 * service. Exporting that private helper from a completed module
 * (Cart) just for reuse isn't a defect fix, so it wasn't touched;
 * a few duplicated lines here is the safer trade-off.
 */

function findMatchingInventoryRecord(inventoryRecords, variantId) {
  return inventoryRecords.find((inv) => (inv.variantId || null) === (variantId || null)) || null;
}

/**
 * Deducts inventory for every item sequentially — sequential BY DESIGN,
 * not an oversight, so each successful deduction is individually
 * trackable and precisely reversible if a LATER item in the same order
 * fails. On any failure partway through, every already-deducted item is
 * restored before the error propagates.
 *
 * KNOWN LIMITATION, flagged rather than hidden: this is a manual
 * compensating-action pattern, not a real multi-document database
 * transaction (this project's environment has no replica-set-backed
 * session available). If a restoration itself fails, that specific
 * item's stock remains incorrectly deducted with no order created to
 * justify it — logged loudly when it happens, but not eliminated.
 */
async function deductInventoryForItems(items) {
  const deducted = [];
  for (const item of items) {
    // eslint-disable-next-line no-await-in-loop -- sequential by design, see file-level note
    const inventoryRecords = await getInventoryForProduct(item.productId);
    const matching = findMatchingInventoryRecord(inventoryRecords, item.variantId);

    if (!matching) {
      // eslint-disable-next-line no-await-in-loop
      await restoreDeductions(deducted);
      throw new ApiError(
        HTTP_STATUS.CONFLICT,
        ERROR_CODES.OUT_OF_STOCK,
        `"${item.productName}" is no longer available.`,
      );
    }

    try {
      // eslint-disable-next-line no-await-in-loop
      await adjustStock(matching.id, {
        delta: -item.quantity,
        reason: STOCK_ADJUSTMENT_REASON.SALE,
      });
      deducted.push({
        inventoryId: matching.id,
        quantity: item.quantity,
        productName: item.productName,
      });
    } catch (err) {
      // eslint-disable-next-line no-await-in-loop
      await restoreDeductions(deducted);
      // Only reinterpret as a friendly "not enough stock" message when the
      // underlying failure genuinely IS that (an OUT_OF_STOCK-coded error
      // from adjustStock's own atomic check). Any other error — a
      // NotFoundError if the record vanished between the check above and
      // this call, or an unexpected environmental failure — propagates
      // as-is, so the real cause is never masked behind a misleading
      // stock message.
      if (err instanceof ApiError && err.errorCode === ERROR_CODES.OUT_OF_STOCK) {
        throw new ApiError(
          HTTP_STATUS.CONFLICT,
          ERROR_CODES.OUT_OF_STOCK,
          `Not enough stock for "${item.productName}".`,
        );
      }
      throw err;
    }
  }
  return deducted;
}

async function restoreDeductions(deducted) {
  for (const { inventoryId, quantity, productName } of deducted) {
    try {
      // eslint-disable-next-line no-await-in-loop -- each restoration must be attempted independently, not batched
      await adjustStock(inventoryId, {
        delta: quantity,
        reason: STOCK_ADJUSTMENT_REASON.CORRECTION,
      });
    } catch (err) {
      logger.error('Failed to roll back an inventory deduction after a failed order creation', {
        inventoryId,
        quantity,
        productName,
        error: err.message,
      });
    }
  }
}

/**
 * Creates an order from the caller's current cart.
 *
 * Sequence:
 *   1. Fetch the live, enriched cart (Cart's own service) — this is
 *      where the CURRENT price comes from, about to be frozen.
 *   2. Reject an empty cart before any side effects.
 *   3. Deduct inventory sequentially, with rollback on partial failure.
 *   4. Build frozen item snapshots from the cart's live prices.
 *   5. Generate a unique order number, build address snapshots, create
 *      the order. If THIS step fails after deduction succeeded, the
 *      deduction is also rolled back.
 *   6. Clear the cart — ONLY after the order is successfully created,
 *      per this sprint's explicit rule.
 */
export async function createOrderFromCart(userId, { shippingAddress, billingAddress }) {
  const cart = await getCart(userId);
  if (!cart.items || cart.items.length === 0) {
    throw new ApiError(
      HTTP_STATUS.BAD_REQUEST,
      ERROR_CODES.CART_EMPTY,
      'Cannot create an order from an empty cart.',
    );
  }

  const deducted = await deductInventoryForItems(cart.items);

  try {
    const orderItems = cart.items.map((item) => ({
      productId: item.productId,
      variantId: item.variantId,
      nameSnapshot: item.productName,
      priceSnapshot: item.unitPrice,
      quantity: item.quantity,
    }));
    const totalAmount = orderItems.reduce(
      (sum, item) => sum + item.priceSnapshot * item.quantity,
      0,
    );
    const orderNumber = await generateOrderNumber();
    const shippingSnapshot = toAddressSnapshot(shippingAddress);
    const billingSnapshot = toAddressSnapshot(billingAddress || shippingAddress);

    const order = await repoCreateOrder({
      orderNumber,
      userId,
      items: orderItems,
      totalAmount,
      currency: cart.currency,
      shippingAddress: shippingSnapshot,
      billingAddress: billingSnapshot,
    });

    await clearCustomerCart(userId);

    // Additive only — see auth.service.js's register() for the same
    // pattern. The profile lookup itself is also wrapped: even a
    // failure fetching the customer's email/name for the notification
    // must never affect an order that has already been successfully
    // created.
    getProfile(userId)
      .then((profile) =>
        eventBus.publish(DOMAIN_EVENTS.ORDER_CREATED, {
          userId,
          orderId: order._id.toString(),
          email: profile.email,
          name: profile.name,
          orderNumber: order.orderNumber,
          items: orderItems.map((item) => ({
            name: item.nameSnapshot,
            quantity: item.quantity,
            priceSnapshot: item.priceSnapshot,
          })),
          totalAmount: order.totalAmount,
          currency: order.currency,
        }),
      )
      .catch(() => {});

    return toOrderDto(order);
  } catch (err) {
    await restoreDeductions(deducted);
    throw err;
  }
}

export async function getOrderByNumberForCustomer(orderNumber, userId) {
  const order = await findByOrderNumberForUser(orderNumber, userId);
  if (!order) {
    throw new NotFoundError('Order not found.');
  }
  return toOrderDto(order);
}

export async function getOrderByIdAdmin(orderId) {
  const order = await repoFindById(orderId);
  if (!order) {
    throw new NotFoundError('Order not found.');
  }
  return toOrderDto(order);
}

export async function getCustomerOrderHistory(userId, { limit, cursor } = {}) {
  const { items, nextCursor } = await listForUser(userId, { limit, cursor });
  return { orders: items.map(toOrderDto), nextCursor };
}

export async function getAdminOrderList({ status, limit, cursor } = {}) {
  const { items, nextCursor } = await listForAdmin({ status, limit, cursor });
  return { orders: items.map(toOrderDto), nextCursor };
}

export async function updateOrderStatus(orderId, newStatus) {
  const order = await repoFindById(orderId);
  if (!order) {
    throw new NotFoundError('Order not found.');
  }
  if (!isValidStatusTransition(order.status, newStatus)) {
    throw new ApiError(
      HTTP_STATUS.CONFLICT,
      ERROR_CODES.INVALID_STATE_TRANSITION,
      `Cannot transition an order from "${order.status}" to "${newStatus}".`,
    );
  }
  const updated = await repoUpdateStatus(orderId, newStatus);
  return toOrderDto(updated);
}

export default {
  createOrderFromCart,
  getOrderByNumberForCustomer,
  getOrderByIdAdmin,
  getCustomerOrderHistory,
  getAdminOrderList,
  updateOrderStatus,
};
