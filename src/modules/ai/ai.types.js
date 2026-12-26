/**
 * ai.types.js — Sprint 12 (AI Gateway) foundational shapes.
 * Zero dependencies; every other AI file builds on this one.
 *
 * Provider contract: every provider implements
 *   { name, model, isConfigured(), async complete({system, prompt, maxTokens}) -> {text, provider, model, usage?} }
 * The gateway never talks to a vendor SDK directly — plain HTTPS via
 * fetch (Node >= 18), so swapping providers is a config change, not a
 * code change, and no vendor package is added to the dependency tree.
 */
export const AI_PROVIDERS = Object.freeze({
  MOCK: 'mock',
  CLAUDE: 'claude',
  OPENAI: 'openai',
  GEMINI: 'gemini',
  OLLAMA: 'ollama',
});

export const AI_TASKS = Object.freeze({
  PRODUCT_DESCRIPTION: 'product-description',
  SUPPORT_REPLY: 'support-reply',
  REVIEW_SUMMARY: 'review-summary',
  SEO_CONTENT: 'seo-content',
  PRODUCT_TAGS: 'product-tags',
  CATEGORY_SUGGESTION: 'category-suggestion',
  TRANSLATION: 'translation',
  MODERATION: 'moderation',
  CHAT: 'chat',
});

export const DEFAULT_MODELS = Object.freeze({
  [AI_PROVIDERS.CLAUDE]: 'claude-sonnet-4-5',
  [AI_PROVIDERS.OPENAI]: 'gpt-4o-mini',
  [AI_PROVIDERS.GEMINI]: 'gemini-2.0-flash',
  [AI_PROVIDERS.OLLAMA]: 'llama3.1',
  [AI_PROVIDERS.MOCK]: 'mock-1',
});

export default { AI_PROVIDERS, AI_TASKS, DEFAULT_MODELS };
