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

describe('Sprint 12 remaining AI features', () => {
  it('seo/tags/category fall back deterministically with mock', async () => {
    aiService.__setAiProviderForTests(null);
    const seo = await aiService.generateSeoContent({ name: 'Leather Running Shoes', category: 'Footwear' });
    assert.equal(seo.seo.slug, 'leather-running-shoes');
    assert.ok(seo.seo.metaDescription.length <= 155);
    assert.equal(seo.promptVersion, '1.0.0');
    const tags = await aiService.generateProductTags({ name: 'Leather Running Shoes', category: 'Footwear' });
    assert.ok(tags.tags.includes('leather'));
    const cat = await aiService.suggestCategory({ name: 'Running Shoes', categories: ['Footwear Shoes', 'Kitchen'] });
    assert.equal(cat.category, 'Footwear Shoes');
  });
  it('translation and chat run via provider', async () => {
    const t = await aiService.translateText({ text: 'Hello', targetLanguage: 'Hindi' });
    assert.ok(t.text.length > 0);
    const c = await aiService.chat({ message: 'Shoes dikhao' });
    assert.equal(c.task, 'chat');
  });
  it('moderation blocks personal data locally, reviews unparseable AI verdict', async () => {
    const blocked = await aiService.moderateContent({ text: 'call me on 9876543210 please' });
    assert.equal(blocked.verdict, 'block');
    const ok = await aiService.moderateContent({ text: 'Great product, loved it' });
    assert.equal(ok.verdict, 'review');
  });
  it('retries transient provider failures and records usage', async () => {
    let calls = 0;
    aiService.__setAiProviderForTests({ name: 'flaky', model: 'm', complete: async () => {
      calls += 1; if (calls < 3) throw new Error('transient');
      return { text: 'done', provider: 'flaky', model: 'm', usage: { input_tokens: 10, output_tokens: 5 } };
    }});
    const r = await aiService.chat({ message: 'hi' });
    assert.equal(r.attempts, 3);
    assert.equal(r.usage.totalTokens, 15);
    assert.equal(r.usage.estimated, false);
    aiService.__setAiProviderForTests(null);
    assert.ok(aiService.usageSummary().totals.calls >= 1);
    assert.ok(aiService.listPrompts().some((p) => p.task === 'chat' && p.version === '1.0.0'));
  });
});
