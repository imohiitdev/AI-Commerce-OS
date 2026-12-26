/**
 * Automation Gateway (Sprint 18): n8n / Zapier / any webhook consumer.
 * Outbound: domain events -> signed HTTPS webhooks (HMAC-SHA256,
 * `x-commerce-signature: sha256=...`), retry with backoff, delivery log.
 * Inbound: external workflows POST events back with a shared secret
 * (`x-automation-secret`), republished on the internal event bus.
 * SSRF guard: only https URLs (http allowed for localhost in dev/tests).
 */
import crypto from 'node:crypto';

export const AUTOMATION_EVENTS = ['user.registered','order.created','order.cancelled','payment.succeeded','payment.failed','inventory.low_stock','inventory.restored','*'];
const subscriptions = new Map();
const deliveries = [];
let seq = 0;

export function isSafeWebhookUrl(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol === 'https:') return true;
    return u.protocol === 'http:' && ['localhost','127.0.0.1'].includes(u.hostname);
  } catch { return false; }
}
export function signPayload(secret, body) {
  return 'sha256=' + crypto.createHmac('sha256', secret).update(body).digest('hex');
}
export function verifySignature(secret, body, signature) {
  if (!secret || !signature) return false;
  const expected = signPayload(secret, body);
  return expected.length === signature.length && crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(signature));
}
export function createSubscription({ url, events = ['*'], secret, description = '' }) {
  if (!isSafeWebhookUrl(url)) throw new Error('Webhook URL must be https (http only for localhost).');
  const bad = events.filter((e) => !AUTOMATION_EVENTS.includes(e));
  if (bad.length) throw new Error(`Unknown events: ${bad.join(', ')}`);
  const sub = { id: `sub_${++seq}`, url, events, secret: secret || crypto.randomBytes(24).toString('hex'), description, active: true, createdAt: new Date().toISOString() };
  subscriptions.set(sub.id, sub);
  return sub;
}
export const listSubscriptions = () => [...subscriptions.values()].map(({ secret, ...s }) => ({ ...s, secretConfigured: Boolean(secret) }));
export function deleteSubscription(id) { return subscriptions.delete(id); }
export const listDeliveries = (limit = 50) => deliveries.slice(-limit).reverse();

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function deliver(sub, event, payload, { fetchImpl = fetch, maxRetries = 2, timeoutMs = 10000 } = {}) {
  const body = JSON.stringify({ event, data: payload, sentAt: new Date().toISOString(), source: 'ai-commerce-os' });
  let lastStatus = null;
  for (let attempt = 1; attempt <= maxRetries + 1; attempt += 1) {
    try {
      const ctrl = new AbortController(); const t = setTimeout(() => ctrl.abort(), timeoutMs);
      const res = await fetchImpl(sub.url, { method: 'POST', signal: ctrl.signal,
        headers: { 'content-type': 'application/json', 'x-commerce-event': event, 'x-commerce-signature': signPayload(sub.secret, body) }, body });
      clearTimeout(t); lastStatus = res.status;
      if (res.ok) { const d = { subscriptionId: sub.id, event, status: 'delivered', httpStatus: res.status, attempts: attempt, at: new Date().toISOString() }; deliveries.push(d); return d; }
    } catch { lastStatus = null; }
    if (attempt <= maxRetries) await sleep(Math.min(100 * 2 ** attempt, 1000));
  }
  const d = { subscriptionId: sub.id, event, status: 'failed', httpStatus: lastStatus, attempts: maxRetries + 1, at: new Date().toISOString() };
  deliveries.push(d); return d;
}
export async function dispatchEvent(event, payload, opts) {
  const targets = [...subscriptions.values()].filter((s) => s.active && (s.events.includes('*') || s.events.includes(event)));
  return Promise.all(targets.map((s) => deliver(s, event, payload, opts)));
}
/** Subscribe dispatcher to the internal bus for every automation event. */
export function wireAutomation(eventBus) {
  return AUTOMATION_EVENTS.filter((e) => e !== '*').map((e) => eventBus.subscribe(e, (payload) => dispatchEvent(e, payload)));
}
export function __resetAutomationForTests() { subscriptions.clear(); deliveries.length = 0; seq = 0; }
export default { createSubscription, listSubscriptions, deleteSubscription, dispatchEvent, deliver, signPayload, verifySignature, isSafeWebhookUrl, wireAutomation, listDeliveries };
