/**
 * ai.prompts.js — pure prompt builders. No I/O, fully unit-testable.
 * Guardrail baked into every prompt: the model may only use facts it
 * was given. It must never invent prices, stock, delivery promises,
 * or policies — the exact failure mode that makes AI commerce risky.
 */
const FACTS_RULE =
  'Use ONLY the facts provided. Never invent prices, discounts, stock levels, delivery dates, or policies. If a fact is missing, leave it out.';

export function productDescriptionPrompt({ name, category, features = [], tone = 'friendly' }) {
  return {
    system: `You write concise, honest e-commerce product descriptions. ${FACTS_RULE}`,
    prompt: [
      `Write a ${tone} product description (80-120 words) plus 3 short bullet benefits.`,
      `Product: ${name}`,
      category ? `Category: ${category}` : null,
      features.length ? `Features: ${features.join('; ')}` : null,
    ]
      .filter(Boolean)
      .join('\n'),
  };
}

export function supportReplyPrompt({ customerMessage, orderStatus, storeName = 'our store' }) {
  return {
    system:
      `You draft customer-support replies for ${storeName}. Be warm, brief, and specific. ` +
      `${FACTS_RULE} Never promise a refund or replacement; say the team will review. ` +
      'Sign off as "Team ' + storeName + '".',
    prompt: [
      `Customer message: ${customerMessage}`,
      orderStatus ? `Known order status: ${orderStatus}` : 'Known order status: unknown',
      'Draft the reply.',
    ].join('\n'),
  };
}

export function reviewSummaryPrompt({ productName, reviews = [] }) {
  const lines = reviews.map((r) => `- ${r.rating}/5: ${r.title || ''} ${r.body || ''}`.trim());
  return {
    system: `You summarise product reviews honestly, including criticism. ${FACTS_RULE}`,
    prompt: [
      `Summarise these ${reviews.length} reviews for "${productName}" in 3-4 sentences: what buyers love, what they complain about, and who it suits.`,
      ...lines,
    ].join('\n'),
  };
}



export function seoContentPrompt({ name, category, features = [], keywords = [] }) {
  return { system: `You write SEO metadata for e-commerce products. ${FACTS_RULE} Reply with JSON only: {"title":string<=60,"metaDescription":string<=155,"slug":string,"keywords":[string]}.`,
    prompt: [`Product: ${name}`, category?`Category: ${category}`:null, features.length?`Features: ${features.join('; ')}`:null, keywords.length?`Target keywords: ${keywords.join(', ')}`:null].filter(Boolean).join('\n') };
}
export function productTagsPrompt({ name, category, description = '' }) {
  return { system: `You tag e-commerce products. ${FACTS_RULE} Reply with a JSON array of 5-10 short lowercase tags only.`,
    prompt: `Product: ${name}\nCategory: ${category||'unknown'}\nDescription: ${description}` };
}
export function categorySuggestionPrompt({ name, description = '', categories = [] }) {
  return { system: `You classify products into EXISTING store categories only. ${FACTS_RULE} Reply JSON only: {"category":string,"confidence":number,"reason":string}. Never invent a category outside the list.`,
    prompt: `Product: ${name}\nDescription: ${description}\nExisting categories: ${categories.join(', ')}` };
}
export function translationPrompt({ text, targetLanguage, sourceLanguage = 'auto' }) {
  return { system: 'You translate e-commerce copy faithfully. Preserve meaning, numbers, brand names and formatting. Output the translation only, no explanation.',
    prompt: `Translate from ${sourceLanguage} to ${targetLanguage}:\n${text}` };
}
export function moderationPrompt({ text }) {
  return { system: 'You moderate user-generated commerce content (reviews/comments). Reply JSON only: {"verdict":"allow|review|block","reasons":[string]}. Block hate, threats, explicit sexual content, scams and personal data. Flag spam and profanity for review.',
    prompt: `Content:\n${text}` };
}
export function chatPrompt({ message, history = [], storeName = 'our store', catalogContext = '' }) {
  const turns = history.slice(-10).map(h=>`${h.role}: ${h.content}`).join('\n');
  return { system: `You are the shopping assistant for ${storeName}. Help customers find products and answer store questions. ${FACTS_RULE} If you do not know, say so and offer human support. Never take payment details in chat.`,
    prompt: [catalogContext?`Catalog context:\n${catalogContext}`:null, turns?`Conversation:\n${turns}`:null, `customer: ${message}`, 'assistant:'].filter(Boolean).join('\n') };
}
export default { productDescriptionPrompt, supportReplyPrompt, reviewSummaryPrompt, seoContentPrompt, productTagsPrompt, categorySuggestionPrompt, translationPrompt, moderationPrompt, chatPrompt };
