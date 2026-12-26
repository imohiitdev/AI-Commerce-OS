import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
describe('frontend (Sprint 19)',()=>{
 it('store + admin + AI chat views wired to real APIs', async()=>{
   const html=await readFile(new URL('../../../public/index.html',import.meta.url),'utf8');
   for(const needle of ['/api/v1/products','/api/v1/admin/analytics/dashboard','/api/v1/ai/chat','id="view-store"','id="view-admin"','Add to cart'])
     assert.ok(html.includes(needle), needle);
   assert.ok(!html.includes('eval('));
 });
});
