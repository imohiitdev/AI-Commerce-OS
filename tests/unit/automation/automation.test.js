import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
process.env.NODE_ENV='test'; process.env.MONGO_URI='mongodb://localhost:27017/test';
process.env.JWT_ACCESS_SECRET='test-access'; process.env.JWT_REFRESH_SECRET='test-refresh';
const svc = await import('../../../src/modules/automation/automation.service.js');
describe('automation gateway',()=>{
 beforeEach(()=>svc.__resetAutomationForTests());
 it('SSRF guard: https or localhost only',()=>{
   assert.equal(svc.isSafeWebhookUrl('https://n8n.example.com/webhook'),true);
   assert.equal(svc.isSafeWebhookUrl('http://evil.example.com/hook'),false);
   assert.equal(svc.isSafeWebhookUrl('http://localhost:5678/webhook'),true);
   assert.throws(()=>svc.createSubscription({url:'http://169.254.169.254/latest'}));
 });
 it('HMAC sign/verify roundtrip, tamper fails',()=>{
   const sig=svc.signPayload('secret','{"a":1}');
   assert.equal(svc.verifySignature('secret','{"a":1}',sig),true);
   assert.equal(svc.verifySignature('secret','{"a":2}',sig),false);
 });
 it('dispatches only subscribed events with signature header',async()=>{
   svc.createSubscription({url:'https://hooks.example.com/a',events:['order.created'],secret:'s3cret-s3cret-s3cret'});
   svc.createSubscription({url:'https://hooks.example.com/b',events:['payment.failed'],secret:'s3cret-s3cret-s3cret'});
   const seen=[];
   const fetchImpl=async(url,opts)=>{seen.push({url,opts});return{ok:true,status:200};};
   const r=await svc.dispatchEvent('order.created',{orderId:'1'},{fetchImpl});
   assert.equal(r.length,1); assert.equal(seen[0].url,'https://hooks.example.com/a');
   assert.match(seen[0].opts.headers['x-commerce-signature'],/^sha256=/);
   assert.equal(svc.listDeliveries()[0].status,'delivered');
 });
 it('retries then records failure',async()=>{
   svc.createSubscription({url:'https://hooks.example.com/x',secret:'s3cret-s3cret-s3cret'});
   let calls=0; const fetchImpl=async()=>{calls+=1;return{ok:false,status:500};};
   const r=await svc.dispatchEvent('order.created',{},{fetchImpl,maxRetries:2});
   assert.equal(calls,3); assert.equal(r[0].status,'failed');
 });
 it('list never leaks secrets',()=>{
   svc.createSubscription({url:'https://hooks.example.com/y',secret:'topsecret-topsecret'});
   assert.equal(JSON.stringify(svc.listSubscriptions()).includes('topsecret'),false);
 });
});
