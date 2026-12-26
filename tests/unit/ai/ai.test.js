import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.MONGO_URI = 'mongodb://localhost:27017/test';
process.env.JWT_ACCESS_SECRET = 'a';
process.env.JWT_REFRESH_SECRET = 'b';

const { productDescriptionPrompt, supportReplyPrompt, reviewSummaryPrompt } = await import(
  '../../../src/modules/ai/ai.prompts.js'
);
const { createAiProvider } = await import('../../../src/modules/ai/ai.provider.js');
const aiService = await import('../../../src/modules/ai/ai.service.js');

describe('AI prompts — facts-only guardrail', () => {
  it('product prompt carries name/features and forbids invented prices', () => {
    const { system, prompt } = productDescriptionPrompt({ name: 'Shoes', features: ['leather'] });
    assert.match(system, /Never invent prices/);
    assert.match(prompt, /Shoes/);
    assert.match(prompt, /leather/);
  });
  it('support prompt never promises refunds', () => {
    const { system } = supportReplyPrompt({ customerMessage: 'refund please' });
    assert.match(system, /Never promise a refund/);
  });
  it('review summary includes ratings', () => {
    const { prompt } = reviewSummaryPrompt({ productName: 'Shoes', reviews: [{ rating: 5, title: 'Great', body: 'Comfy' }] });
    assert.match(prompt, /5\/5/);
  });
});

describe('AI provider selection', () => {
  it('defaults to mock with no keys', () => {
    const p = createAiProvider({ provider: 'mock' });
    assert.equal(p.name, 'mock');
    assert.equal(p.fellBack, false);
  });
  it('falls back to mock when chosen provider has no key', () => {
    const p = createAiProvider({ provider: 'claude', claudeApiKey: undefined });
    assert.equal(p.name, 'mock');
    assert.equal(p.fellBack, true);
    assert.equal(p.requestedProvider, 'claude');
  });
  it('uses claude when key present (no network call made)', () => {
    const p = createAiProvider({ provider: 'claude', claudeApiKey: 'test-key' });
    assert.equal(p.name, 'claude');
    assert.equal(p.fellBack, false);
  });
  it('mock completion is deterministic and labelled', async () => {
    const p = createAiProvider({ provider: 'mock' });
    const r = await p.complete({ system: 's', prompt: 'Write about shoes' });
    assert.match(r.text, /\[mock-ai\]/);
  });
});

describe('AI service', () => {
  it('generates a description via mock provider', async () => {
    aiService.__setAiProviderForTests(null);
    const r = await aiService.generateProductDescription({ name: 'Shoes' });
    assert.equal(r.provider, 'mock');
    assert.ok(r.text.length > 0);
  });
  it('provider failure becomes 503, not a leak', async () => {
    aiService.__setAiProviderForTests({
      name: 'boom', model: 'x',
      complete: async () => { throw new Error('secret upstream detail'); },
    });
    await assert.rejects(
      () => aiService.draftSupportReply({ customerMessage: 'hi' }),
      (err) => err.statusCode === 503 && !/secret/.test(err.message),
    );
    aiService.__setAiProviderForTests(null);
  });
  it('empty review summary needs no AI call', async () => {
    const r = await aiService.summarizeReviews({ productName: 'X', reviews: [] });
    assert.match(r.text, /No reviews yet/);
  });
});

describe('recommendation scoring', () => {
  const seed = { id: '1', categoryId: 'c1', searchKeywords: ['running', 'leather'] };
  const candidates = [
    { id: '1', categoryId: 'c1', searchKeywords: ['running'] },
    { id: '2', categoryId: 'c1', searchKeywords: ['running', 'leather'], ratingAverage: 5 },
    { id: '3', categoryId: 'c2', searchKeywords: ['kitchen'] },
    { id: '4', categoryId: 'c2', searchKeywords: ['leather'] },
  ];
  it('excludes seed and unrelated, ranks best first with reasons', () => {
    const ranked = aiService.scoreRecommendations(seed, candidates);
    assert.deepEqual(ranked.map((r) => r.product.id), ['2', '4']);
    assert.ok(ranked[0].reasons.includes('same category'));
  });
});
