/**
 * ai.service.js — AI Gateway orchestration (Sprint 12).
 * Tasks: product descriptions, support-reply drafts, review summaries,
 * and catalog recommendations. Recommendations are deterministic
 * scoring over the real catalog (same category / shared keywords /
 * rating) — the model is never allowed to invent products.
 */
import { createAiProvider } from './ai.provider.js';
import { productDescriptionPrompt, supportReplyPrompt, reviewSummaryPrompt } from './ai.prompts.js';
import { ExternalServiceError } from '../../utils/ApiError.js';

let providerOverride = null;
/** Test seam: inject a fake provider. Pass null to reset. */
export function __setAiProviderForTests(provider) {
  providerOverride = provider;
}
function provider() {
  return providerOverride || createAiProvider();
}

async function runTask(promptParts, maxTokens) {
  const p = provider();
  try {
    const result = await p.complete({ ...promptParts, maxTokens });
    if (!result.text) throw new Error('empty completion');
    return { text: result.text.trim(), provider: result.provider, model: result.model, usage: result.usage ?? null };
  } catch {
    throw new ExternalServiceError('AI service is temporarily unavailable. Please try again shortly.');
  }
}

export function getAiStatus() {
  const p = provider();
  return { provider: p.name, model: p.model, requestedProvider: p.requestedProvider ?? p.name, fellBackToMock: Boolean(p.fellBack) };
}

export async function generateProductDescription(input) {
  return runTask(productDescriptionPrompt(input), 600);
}

export async function draftSupportReply(input) {
  return runTask(supportReplyPrompt(input), 400);
}

export async function summarizeReviews(input) {
  if (!input.reviews?.length) {
    return { text: 'No reviews yet for this product.', provider: 'none', model: null, usage: null };
  }
  return runTask(reviewSummaryPrompt(input), 400);
}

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

export default { getAiStatus, generateProductDescription, draftSupportReply, summarizeReviews, scoreRecommendations };
