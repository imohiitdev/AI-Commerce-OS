import * as svc from './analytics.service.js';
import { fetchAnalyticsRows } from './analytics.repository.js';
import { sendSuccess } from '../../utils/ApiResponse.js';
import { asyncHandler } from '../../utils/asyncHandler.js';
import { HTTP_STATUS } from '../../constants/httpStatus.js';
const range = (req) => ({ from: req.query.from, to: req.query.to });
export const dashboard = asyncHandler(async (req, res) => {
  const { orders, payments } = await fetchAnalyticsRows();
  sendSuccess(res, HTTP_STATUS.OK, {
    summary: svc.revenueSummary(orders, payments, range(req)),
    salesByDay: svc.salesByDay(orders, range(req)).slice(-30),
    topProducts: svc.topProducts(orders, 5),
    customers: svc.customerInsights(orders),
  });
});
export const revenue = asyncHandler(async (req, res) => {
  const { orders, payments } = await fetchAnalyticsRows();
  sendSuccess(res, HTTP_STATUS.OK, svc.revenueSummary(orders, payments, range(req)));
});
export const sales = asyncHandler(async (req, res) => {
  const { orders } = await fetchAnalyticsRows();
  sendSuccess(res, HTTP_STATUS.OK, svc.salesByDay(orders, range(req)));
});
export const products = asyncHandler(async (req, res) => {
  const { orders } = await fetchAnalyticsRows();
  sendSuccess(res, HTTP_STATUS.OK, svc.topProducts(orders, Number(req.query.limit) || 10));
});
export const customers = asyncHandler(async (req, res) => {
  const { orders } = await fetchAnalyticsRows();
  sendSuccess(res, HTTP_STATUS.OK, svc.customerInsights(orders));
});
export default { dashboard, revenue, sales, products, customers };
