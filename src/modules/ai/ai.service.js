/**
 * ai.service.js — AI Gateway orchestration (Sprint 12).
 * Tasks: product descriptions, support-reply drafts, review summaries,
 * and catalog recommendations. Recommendations are deterministic
 * scoring over the real catalog (same category / shared keywords /
 * rating) — the model is never allowed to invent products.
 */
import { createAiProvider } from './ai.provider.js';
import { getPrompt, listPrompts } from './ai.promptRegistry.js';
import { recordUsage, usageSummary } from './ai.usage.js';
import { config } from '../../config/env.js';
import { ExternalServiceError } from '../../utils/ApiError.js';

let providerOverride = null;
/** Test seam: inject a fake provider. Pass null to reset. */
export function __setAiProviderForTests(provider) {
  providerOverride = provider;
}
function provider() {
  return providerOverride || createAiProvider();
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/** Retry with exponential backoff + per-call timeout; usage recorded per success. */
async function runTask(task, input, maxTokens, opts = {}) {
  const promptParts = getPrompt(task, input);
  const p = provider();
  const maxRetries = opts.maxRetries ?? config.ai.maxRetries ?? 2;
  const timeoutMs = opts.timeoutMs ?? config.ai.timeoutMs ?? 30000;
  let lastError;
  for (let attempt = 0; attempt <= maxRetries; attempt += 1) {
    try {
      const result = await p.complete({ system: promptParts.system, prompt: promptParts.prompt, maxTokens, timeoutMs });
      if (!result.text) throw new Error('empty completion');
      const usage = recordUsage({ task, provider: result.provider, model: result.model, usage: result.usage, promptText: promptParts.system + promptParts.prompt, outputText: result.text });
      return { text: result.text.trim(), provider: result.provider, model: result.model, usage, task, promptVersion: promptParts.promptVersion, attempts: attempt + 1 };
    } catch (err) {
      lastError = err;
      if (attempt < maxRetries) await sleep(Math.min(100 * 2 ** attempt, 1000));
    }
  }
  throw new ExternalServiceError('AI service is temporarily unavailable. Please try again shortly.');
}
function parseJson(text, fallback) {
  try { const m = String(text).match(/\{[\s\S]*\}|\[[\s\S]*\]/); return m ? JSON.parse(m[0]) : fallback; } catch { return fallback; }
}
const slugify = (v='') => String(v).toLowerCase().trim().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export { listPrompts, usageSummary };

export function getAiStatus() {
  const p = provider();
  return { provider: p.name, model: p.model, requestedProvider: p.requestedProvider ?? p.name, fellBackToMock: Boolean(p.fellBack) };
}

export async function generateProductDescription(input) {
  return runTask('product-description', input, 600);
}

export async function draftSupportReply(input) {
  return runTask('support-reply', input, 400);
}

export async function summarizeReviews(input) {
  if (!input.reviews?.length) {
    return { text: 'No reviews yet for this product.', provider: 'none', model: null, usage: null };
  }
  return runTask('review-summary', input, 400);
}


export async function generateSeoContent(input) {
  const r = await runTask('seo-content', input, 400);
  const parsed = parseJson(r.text, null);
  const seo = parsed && parsed.title ? parsed : {
    title: String(input.name).slice(0, 60),
    metaDescription: `${input.name}${input.category ? ` — ${input.category}` : ''}. Shop now with WhatsApp booking.`.slice(0, 155),
    slug: slugify(input.name), keywords: input.keywords || [],
  };
  seo.slug = slugify(seo.slug || input.name);
  return { ...r, seo };
}
export async function generateProductTags(input) {
  const r = await runTask('product-tags', input, 200);
  let tags = parseJson(r.text, null);
  if (!Array.isArray(tags) || !tags.length) {
    tags = [...new Set(`${input.name} ${input.category || ''}`.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2))].slice(0, 10);
  }
  return { ...r, tags: tags.map((t) => String(t).toLowerCase().trim()).filter(Boolean).slice(0, 10) };
}
export async function suggestCategory(input) {
  const categories = input.categories || [];
  const r = await runTask('category-suggestion', input, 200);
  const parsed = parseJson(r.text, null);
  const match = parsed?.category && categories.find((c) => c.toLowerCase() === String(parsed.category).toLowerCase());
  if (match) return { ...r, category: match, confidence: Math.min(Math.max(Number(parsed.confidence) || 0.5, 0), 1), reason: parsed.reason || '' };
  // Deterministic fallback: keyword overlap with existing categories only.
  const hay = `${input.name} ${input.description || ''}`.toLowerCase();
  const scored = categories.map((c) => ({ c, score: c.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && hay.includes(w)).length })).sort((a, b) => b.score - a.score);
  return { ...r, category: scored[0]?.score ? scored[0].c : (categories[0] || null), confidence: scored[0]?.score ? 0.6 : 0.2, reason: 'keyword-overlap fallback' };
}
export async function translateText(input) { return runTask('translation', input, 800); }
const BLOCK_PATTERNS = [/\b(kill|murder|bomb)\b.*\b(you|them|him|her)\b/i, /(\+?\d[\s-]?){10,}/, /[\w.+-]+@[\w-]+\.[\w.]+/];
export function localModeration(text = '') {
  const reasons = [];
  if (BLOCK_PATTERNS.some((re) => re.test(text))) reasons.push('possible threat or personal data');
  const links = (String(text).match(/https?:\/\//g) || []).length;
  if (links >= 3) reasons.push('link spam');
  if (/(.)\1{9,}/.test(text)) reasons.push('character spam');
  return reasons;
}
export async function moderateContent(input) {
  const local = localModeration(input.text);
  if (local.length) return { verdict: 'block', reasons: local, provider: 'local-rules', model: null, task: 'moderation' };
  const r = await runTask('moderation', input, 200);
  const parsed = parseJson(r.text, null);
  const verdict = ['allow', 'review', 'block'].includes(parsed?.verdict) ? parsed.verdict : 'review';
  return { ...r, verdict, reasons: Array.isArray(parsed?.reasons) ? parsed.reasons : ['ai verdict unparseable — human review'] };
}
export async function chat(input) { return runTask('chat', input, 500); }

/**
 * Pure scoring: candidates ranked against a seed product.
 * Same category +3, each shared keyword +2, rating adds up to +1.
 * Exported for unit tests; the route feeds it real catalog rows.
 */
export function scoreRecommendations(seed, candidates, limit = 5) {
  const seedKeywords = new Set((seed.searchKeywords || []).map((k) => k.toLowerCase()));
  return candidates
    .filter((c) => String(c.id ?? c._id) !== String(seed.id ?? seed._id))
    .map((c) => {
      let score = 0;
      const reasons = [];
      if (String(c.categoryId) === String(seed.categoryId)) { score += 3; reasons.push('same category'); }
      const shared = (c.searchKeywords || []).filter((k) => seedKeywords.has(k.toLowerCase()));
      if (shared.length) { score += shared.length * 2; reasons.push(`shared keywords: ${shared.join(', ')}`); }
      if (c.ratingAverage) { score += c.ratingAverage / 5; reasons.push(`rated ${c.ratingAverage}/5`); }
      return { product: c, score: Math.round(score * 100) / 100, reasons };
    })
    .filter((r) => r.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}

export default { getAiStatus, generateProductDescription, draftSupportReply, summarizeReviews, generateSeoContent, generateProductTags, suggestCategory, translateText, moderateContent, localModeration, chat, scoreRecommendations, listPrompts, usageSummary };
