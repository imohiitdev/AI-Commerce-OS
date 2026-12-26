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

export default { productDescriptionPrompt, supportReplyPrompt, reviewSummaryPrompt };
