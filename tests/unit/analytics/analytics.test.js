import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
process.env.NODE_ENV='test'; process.env.MONGO_URI='mongodb://localhost:27017/test';
process.env.JWT_ACCESS_SECRET='test-access'; process.env.JWT_REFRESH_SECRET='test-refresh';
const svc = await import('../../../src/modules/analytics/analytics.service.js');
const orders=[
 {userId:'u1',status:'paid',totalAmount:10000,currency:'INR',createdAt:'2026-12-01T10:00:00Z',items:[{productId:'p1',nameSnapshot:'Shoes',priceSnapshot:5000,quantity:2}]},
 {userId:'u1',status:'delivered',totalAmount:5000,currency:'INR',createdAt:'2026-12-01T12:00:00Z',items:[{productId:'p2',nameSnapshot:'Cap',priceSnapshot:5000,quantity:1}]},
 {userId:'u2',status:'cancelled',totalAmount:99999,currency:'INR',createdAt:'2026-12-02T10:00:00Z',items:[{productId:'p1',nameSnapshot:'Shoes',priceSnapshot:99999,quantity:1}]},
 {userId:'u3',status:'pending',totalAmount:7000,currency:'INR',createdAt:'2026-12-02T11:00:00Z',items:[]}];
const payments=[
 {status:'succeeded',amount:10000,currency:'INR',createdAt:'2026-12-01T10:00:00Z'},
 {status:'succeeded',amount:5000,currency:'INR',createdAt:'2026-12-01T12:00:00Z'},
 {status:'failed',amount:7000,currency:'INR',createdAt:'2026-12-02T11:00:00Z'}];
describe('revenue dashboard + analytics',()=>{
 it('revenue counts succeeded payments only, cancelled excluded',()=>{
   const r=svc.revenueSummary(orders,payments);
   assert.equal(r.grossRevenue,15000); assert.equal(r.revenueOrders,2);
   assert.equal(r.averageOrderValue,7500); assert.equal(r.cancellationRate,25);
   assert.equal(r.paymentSuccessRate,66.67); assert.equal(r.uniqueCustomers,3);
 });
 it('sales by day and top products',()=>{
   assert.deepEqual(svc.salesByDay(orders),[{date:'2026-12-01',orders:2,revenue:15000}]);
   const top=svc.topProducts(orders); assert.equal(top[0].productId,'p1'); assert.equal(top[0].unitsSold,2);
 });
 it('customer insights repeat rate',()=>{
   const c=svc.customerInsights(orders); assert.equal(c.payingCustomers,1); assert.equal(c.repeatRate,100);
 });
 it('empty data is zeros, not NaN',()=>{
   const r=svc.revenueSummary([],[]); assert.equal(r.grossRevenue,0); assert.equal(r.averageOrderValue,0);
 });
});
