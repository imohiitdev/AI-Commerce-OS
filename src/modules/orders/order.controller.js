import * as orderService from './order.service.js';
import { getProfile } from '../users/users.service.js';
import { eventBus } from '../../events/eventBus.service.js';
import { DOMAIN_EVENTS } from '../../events/eventBus.types.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

/**
 * order.controller.js — HTTP layer for the Orders module, matching the
 * actual exports of order.service.js as built and tested this sprint.
 */

export const createOrder = asyncHandler(async (req, res) => {
  const order = await orderService.createOrderFromCart(req.user.id, {
    shippingAddress: req.body.shippingAddress,
    billingAddress: req.body.billingAddress,
  });
  sendSuccess(res, HTTP_STATUS.CREATED, order);
});

export const getMyOrderByNumber = asyncHandler(async (req, res) => {
  const order = await orderService.getOrderByNumberForCustomer(req.params.orderNumber, req.user.id);
  sendSuccess(res, HTTP_STATUS.OK, order);
});

export const listMyOrders = asyncHandler(async (req, res) => {
  const { orders, nextCursor } = await orderService.getCustomerOrderHistory(req.user.id, {
    limit: req.query.limit,
    cursor: req.query.cursor,
  });
  sendSuccess(res, HTTP_STATUS.OK, orders, {
    pagination: { limit: req.query.limit || 20, nextCursor },
  });
});

export const adminGetOrder = asyncHandler(async (req, res) => {
  const order = await orderService.getOrderByIdAdmin(req.params.id);
  sendSuccess(res, HTTP_STATUS.OK, order);
});

export const adminListOrders = asyncHandler(async (req, res) => {
  const { orders, nextCursor } = await orderService.getAdminOrderList({
    status: req.query.status,
    limit: req.query.limit,
    cursor: req.query.cursor,
  });
  sendSuccess(res, HTTP_STATUS.OK, orders, {
    pagination: { limit: req.query.limit || 20, nextCursor },
  });
});

export const adminUpdateOrderStatus = asyncHandler(async (req, res) => {
  const order = await orderService.updateOrderStatus(req.params.id, req.body.status);

  // Additive only — see auth.service.js's register() for the same
  // pattern. Deliberately placed here (the admin-direct HTTP path),
  // NOT inside the shared updateOrderStatus service function: Payment
  // failures also call that same function to cancel an order, but
  // already send their own PAYMENT_FAILED-based cancellation message.
  // Publishing here too would double-notify the customer for that
  // case. This path only fires for a genuine admin-initiated
  // cancellation, unrelated to payment.
  if (req.body.status === 'cancelled') {
    getProfile(order.userId)
      .then((profile) =>
        eventBus.publish(DOMAIN_EVENTS.ORDER_CANCELLED, {
          userId: order.userId,
          orderId: order.id,
          email: profile.email,
          name: profile.name,
          orderNumber: order.orderNumber,
          reason: 'Cancelled by an administrator.',
        }),
      )
      .catch(() => {});
  }

  sendSuccess(res, HTTP_STATUS.OK, order);
});

export default {
  createOrder,
  getMyOrderByNumber,
  listMyOrders,
  adminGetOrder,
  adminListOrders,
  adminUpdateOrderStatus,
};
