/**
 * Revenue Dashboard + Analytics Engine (Sprints 14–15).
 * Pure aggregation functions over plain order/payment rows (minor units),
 * so every number is unit-testable without a database. Revenue counts
 * only money actually collected: succeeded payments / paid+ orders.
 * Cancelled and pending orders never inflate revenue.
 */
export const REVENUE_ORDER_STATUSES = ['paid', 'fulfilled', 'delivered'];
const dayKey = (d) => new Date(d).toISOString().slice(0, 10);
const inRange = (d, from, to) => (!from || new Date(d) >= new Date(from)) && (!to || new Date(d) <= new Date(to));

export function revenueSummary(orders = [], payments = [], { from, to } = {}) {
  const os = orders.filter((o) => inRange(o.createdAt, from, to));
  const ps = payments.filter((p) => inRange(p.createdAt, from, to));
  const revenueOrders = os.filter((o) => REVENUE_ORDER_STATUSES.includes(o.status));
  const grossRevenue = ps.filter((p) => p.status === 'succeeded').reduce((a, p) => a + p.amount, 0);
  const byStatus = {};
  for (const o of os) { byStatus[o.status] = (byStatus[o.status] || 0) + 1; }
  const paymentAttempts = ps.length;
  const paymentSucceeded = ps.filter((p) => p.status === 'succeeded').length;
  return {
    grossRevenue, // minor units, succeeded payments only
    currency: ps.find((p) => p.status === 'succeeded')?.currency || os[0]?.currency || 'USD',
    ordersTotal: os.length,
    revenueOrders: revenueOrders.length,
    averageOrderValue: revenueOrders.length ? Math.round(revenueOrders.reduce((a, o) => a + o.totalAmount, 0) / revenueOrders.length) : 0,
    ordersByStatus: byStatus,
    cancellationRate: os.length ? +(100 * (byStatus.cancelled || 0) / os.length).toFixed(2) : 0,
    paymentSuccessRate: paymentAttempts ? +(100 * paymentSucceeded / paymentAttempts).toFixed(2) : 0,
    uniqueCustomers: new Set(os.map((o) => String(o.userId))).size,
  };
}

export function salesByDay(orders = [], { from, to } = {}) {
  const map = new Map();
  for (const o of orders.filter((x) => REVENUE_ORDER_STATUSES.includes(x.status) && inRange(x.createdAt, from, to))) {
    const k = dayKey(o.createdAt);
    const cur = map.get(k) || { date: k, orders: 0, revenue: 0 };
    cur.orders += 1; cur.revenue += o.totalAmount; map.set(k, cur);
  }
  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}

export function topProducts(orders = [], limit = 10) {
  const map = new Map();
  for (const o of orders.filter((x) => REVENUE_ORDER_STATUSES.includes(x.status))) {
    for (const item of o.items || []) {
      const id = String(item.productId);
      const cur = map.get(id) || { productId: id, name: item.nameSnapshot, unitsSold: 0, revenue: 0 };
      cur.unitsSold += item.quantity; cur.revenue += item.priceSnapshot * item.quantity; map.set(id, cur);
    }
  }
  return [...map.values()].sort((a, b) => b.revenue - a.revenue).slice(0, Math.min(limit, 50));
}

export function customerInsights(orders = []) {
  const map = new Map();
  for (const o of orders.filter((x) => REVENUE_ORDER_STATUSES.includes(x.status))) {
    const id = String(o.userId);
    const cur = map.get(id) || { userId: id, orders: 0, totalSpent: 0 };
    cur.orders += 1; cur.totalSpent += o.totalAmount; map.set(id, cur);
  }
  const customers = [...map.values()];
  const repeat = customers.filter((c) => c.orders > 1).length;
  return {
    payingCustomers: customers.length,
    repeatCustomers: repeat,
    repeatRate: customers.length ? +(100 * repeat / customers.length).toFixed(2) : 0,
    topCustomers: customers.sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 10),
  };
}
export default { revenueSummary, salesByDay, topProducts, customerInsights };
