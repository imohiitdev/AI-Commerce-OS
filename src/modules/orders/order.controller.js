import * as orderService from './order.service.js';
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
