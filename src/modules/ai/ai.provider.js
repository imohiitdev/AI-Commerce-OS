/**
 * ai.provider.js — provider selection with safe fallback.
 * AI_PROVIDER picks the vendor; if that vendor has no key configured
 * the gateway falls back to the offline mock instead of crashing the
 * API — commerce keeps working, AI degrades gracefully.
 */
import { config } from '../../config/env.js';
import { AI_PROVIDERS, DEFAULT_MODELS } from './ai.types.js';
import { createMockProvider } from './providers/mock.provider.js';
import {
  createClaudeProvider,
  createOpenAiProvider,
  createGeminiProvider,
  createOllamaProvider,
} from './providers/httpProviders.js';

export function createAiProvider(aiConfig = config.ai, fetchImpl) {
  const wanted = aiConfig?.provider || AI_PROVIDERS.MOCK;
  const model = aiConfig?.model || DEFAULT_MODELS[wanted] || DEFAULT_MODELS.mock;
  let provider;
  switch (wanted) {
    case AI_PROVIDERS.CLAUDE:
      provider = createClaudeProvider({ apiKey: aiConfig.claudeApiKey, model, fetchImpl });
      break;
    case AI_PROVIDERS.OPENAI:
      provider = createOpenAiProvider({ apiKey: aiConfig.openaiApiKey, model, fetchImpl });
      break;
    case AI_PROVIDERS.GEMINI:
      provider = createGeminiProvider({ apiKey: aiConfig.geminiApiKey, model, fetchImpl });
      break;
    case AI_PROVIDERS.OLLAMA:
      provider = createOllamaProvider({ baseUrl: aiConfig.ollamaBaseUrl, model, fetchImpl });
      break;
    default:
      provider = createMockProvider();
  }
  if (!provider.isConfigured()) {
    return { ...createMockProvider(), requestedProvider: wanted, fellBack: true };
  }
  return { ...provider, requestedProvider: wanted, fellBack: false };
}

export default createAiProvider;
