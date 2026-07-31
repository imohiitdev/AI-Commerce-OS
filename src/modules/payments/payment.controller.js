import * as paymentService from './payment.service.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';

export const createPaymentIntent = asyncHandler(async (req, res) => {
  const payment = await paymentService.createPaymentIntent(
    req.user.id,
    req.body.orderId,
    req.body.idempotencyKey,
  );
  sendSuccess(res, HTTP_STATUS.CREATED, payment);
});

export const confirmPayment = asyncHandler(async (req, res) => {
  const payment = await paymentService.confirmPayment(req.user.id, req.params.id);
  sendSuccess(res, HTTP_STATUS.OK, payment);
});

export const getPaymentHistory = asyncHandler(async (req, res) => {
  const { payments, nextCursor } = await paymentService.getPaymentHistory(req.user.id, {
    limit: req.query.limit,
    cursor: req.query.cursor,
  });
  sendSuccess(res, HTTP_STATUS.OK, payments, {
    pagination: { limit: req.query.limit || 20, nextCursor },
  });
});

export const getPaymentAuditTrail = asyncHandler(async (req, res) => {
  const auditTrail = await paymentService.getPaymentAuditTrail(req.user.id, req.params.id);
  sendSuccess(res, HTTP_STATUS.OK, auditTrail);
});

export default {
  createPaymentIntent,
  confirmPayment,
  getPaymentHistory,
  getPaymentAuditTrail,
};
