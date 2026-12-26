/**
 * httpProviders.js — Claude / OpenAI / Gemini / Ollama over plain HTTPS.
 * No vendor SDKs. Every call has a timeout; failures throw and the
 * service layer converts them to a 503 AI_SERVICE_UNAVAILABLE —
 * provider error bodies (which can echo request data) are never
 * forwarded to API clients.
 */
async function postJson(url, { headers = {}, body, timeoutMs = 30000, fetchImpl = fetch }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`AI provider responded ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

export function createClaudeProvider({ apiKey, model, fetchImpl } = {}) {
  return {
    name: 'claude',
    model,
    isConfigured: () => Boolean(apiKey),
    async complete({ system, prompt, maxTokens = 600, timeoutMs }) {
      const data = await postJson('https://api.anthropic.com/v1/messages', {
        headers: { 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
        body: { model, max_tokens: maxTokens, system, messages: [{ role: 'user', content: prompt }] },
        fetchImpl, timeoutMs,
      });
      const text = (data.content || []).filter((b) => b.type === 'text').map((b) => b.text).join('');
      return { text, provider: 'claude', model, usage: data.usage || null };
    },
  };
}

export function createOpenAiProvider({ apiKey, model, fetchImpl } = {}) {
  return {
    name: 'openai',
    model,
    isConfigured: () => Boolean(apiKey),
    async complete({ system, prompt, maxTokens = 600, timeoutMs }) {
      const data = await postJson('https://api.openai.com/v1/chat/completions', {
        headers: { authorization: `Bearer ${apiKey}` },
        body: {
          model,
          max_tokens: maxTokens,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: prompt },
          ],
        },
        fetchImpl, timeoutMs,
      });
      return {
        text: data.choices?.[0]?.message?.content || '',
        provider: 'openai',
        model,
        usage: data.usage || null,
      };
    },
  };
}

export function createGeminiProvider({ apiKey, model, fetchImpl } = {}) {
  return {
    name: 'gemini',
    model,
    isConfigured: () => Boolean(apiKey),
    async complete({ system, prompt, maxTokens = 600, timeoutMs }) {
      const data = await postJson(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          headers: { 'x-goog-api-key': apiKey },
          body: {
            systemInstruction: { parts: [{ text: system }] },
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { maxOutputTokens: maxTokens },
          },
          fetchImpl, timeoutMs,
        },
      );
      const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
      return { text, provider: 'gemini', model, usage: data.usageMetadata || null };
    },
  };
}

export function createOllamaProvider({ baseUrl = 'http://localhost:11434', model, fetchImpl } = {}) {
  return {
    name: 'ollama',
    model,
    isConfigured: () => Boolean(baseUrl),
    async complete({ system, prompt, timeoutMs }) {
      const data = await postJson(`${baseUrl.replace(/\/$/, '')}/api/chat`, {
        body: {
          model,
          stream: false,
          messages: [
            { role: 'system', content: system },
            { role: 'user', content: prompt },
          ],
        },
        fetchImpl, timeoutMs,
      });
      return { text: data.message?.content || '', provider: 'ollama', model, usage: null };
    },
  };
}

export default { createClaudeProvider, createOpenAiProvider, createGeminiProvider, createOllamaProvider };
