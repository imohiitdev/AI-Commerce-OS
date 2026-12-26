import * as svc from './automation.service.js';
import eventBus from '../../events/eventBus.service.js';
import { config } from '../../config/env.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
import { AuthError, ValidationError } from '../../utils/ApiError.js';

export const createSubscription = asyncHandler(async (req, res) => {
  try {
    const sub = svc.createSubscription(req.body);
    // Secret returned ONCE at creation so the owner can configure n8n/Zapier.
    sendSuccess(res, HTTP_STATUS.CREATED ?? 201, sub);
  } catch (e) { throw new ValidationError(e.message); }
});
export const listSubscriptions = asyncHandler(async (req, res) => sendSuccess(res, HTTP_STATUS.OK, svc.listSubscriptions()));
export const deleteSubscription = asyncHandler(async (req, res) => {
  if (!svc.deleteSubscription(req.params.id)) throw new ValidationError('Subscription not found.');
  sendSuccess(res, HTTP_STATUS.OK, { deleted: true });
});
export const testSubscription = asyncHandler(async (req, res) => {
  const results = await svc.dispatchEvent('order.created', { test: true, message: 'AI Commerce OS automation test ping' });
  sendSuccess(res, HTTP_STATUS.OK, results);
});
export const deliveries = asyncHandler(async (req, res) => sendSuccess(res, HTTP_STATUS.OK, svc.listDeliveries()));
/** Inbound from n8n/Zapier: shared-secret header, republished internally. */
export const inbound = asyncHandler(async (req, res) => {
  const secret = config.n8n.webhookSecret;
  if (!secret || req.headers['x-automation-secret'] !== secret) throw new AuthError('Invalid automation secret.');
  const { event, data } = req.body;
  await eventBus.publish(`automation.${event}`, data || {});
  sendSuccess(res, HTTP_STATUS.OK, { accepted: true, event: `automation.${event}` });
});
export default { createSubscription, listSubscriptions, deleteSubscription, testSubscription, deliveries, inbound };
