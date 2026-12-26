/**
 * Versioned prompt registry (Sprint 11 foundation, completed Sprint 12).
 * Every AI task resolves its prompt through here so prompt changes are
 * versioned, auditable, and testable — never ad-hoc strings in services.
 */
import * as prompts from './ai.prompts.js';

export const PROMPT_REGISTRY = Object.freeze({
  'product-description': { version: '1.0.0', build: prompts.productDescriptionPrompt },
  'support-reply': { version: '1.0.0', build: prompts.supportReplyPrompt },
  'review-summary': { version: '1.0.0', build: prompts.reviewSummaryPrompt },
  'seo-content': { version: '1.0.0', build: prompts.seoContentPrompt },
  'product-tags': { version: '1.0.0', build: prompts.productTagsPrompt },
  'category-suggestion': { version: '1.0.0', build: prompts.categorySuggestionPrompt },
  translation: { version: '1.0.0', build: prompts.translationPrompt },
  moderation: { version: '1.0.0', build: prompts.moderationPrompt },
  chat: { version: '1.0.0', build: prompts.chatPrompt },
});

export function getPrompt(task, input) {
  const entry = PROMPT_REGISTRY[task];
  if (!entry) throw new Error(`Unknown AI task: ${task}`);
  return { ...entry.build(input), task, promptVersion: entry.version };
}

export function listPrompts() {
  return Object.entries(PROMPT_REGISTRY).map(([task, e]) => ({ task, version: e.version }));
}
export default { PROMPT_REGISTRY, getPrompt, listPrompts };
