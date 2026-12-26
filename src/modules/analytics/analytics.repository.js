import { Order } from '../orders/order.model.js';
import { Payment } from '../payments/payment.model.js';
/** Bounded reads for dashboard aggregation (newest 5000 rows). */
export async function fetchAnalyticsRows(limit = 5000) {
  const [orders, payments] = await Promise.all([
    Order.find().sort({ createdAt: -1 }).limit(limit).lean(),
    Payment.find().sort({ createdAt: -1 }).limit(limit).lean(),
  ]);
  return { orders, payments };
}
export default { fetchAnalyticsRows };
