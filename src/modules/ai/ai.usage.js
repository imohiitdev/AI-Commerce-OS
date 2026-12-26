/**
 * Token-usage tracking. Records provider-reported usage when available,
 * otherwise a conservative character-based estimate (chars/4), clearly
 * flagged estimated:true. In-memory aggregate per task/provider/model;
 * swap the store for Mongo/Redis in multi-instance deployments.
 */
const totals = new Map();
const key = (r) => `${r.task}|${r.provider}|${r.model}`;
export const estimateTokens = (text = '') => Math.max(1, Math.ceil(String(text).length / 4));

export function recordUsage({ task, provider, model, usage, promptText = '', outputText = '' }) {
  const inputTokens = usage?.input_tokens ?? usage?.prompt_tokens ?? usage?.promptTokenCount ?? estimateTokens(promptText);
  const outputTokens = usage?.output_tokens ?? usage?.completion_tokens ?? usage?.candidatesTokenCount ?? estimateTokens(outputText);
  const estimated = !usage;
  const k = key({ task, provider, model });
  const cur = totals.get(k) || { task, provider, model, calls: 0, inputTokens: 0, outputTokens: 0, estimatedCalls: 0 };
  cur.calls += 1; cur.inputTokens += inputTokens; cur.outputTokens += outputTokens;
  if (estimated) cur.estimatedCalls += 1;
  totals.set(k, cur);
  return { inputTokens, outputTokens, totalTokens: inputTokens + outputTokens, estimated };
}

export function usageSummary() {
  const rows = [...totals.values()];
  return {
    rows,
    totals: rows.reduce((a, r) => ({
      calls: a.calls + r.calls,
      inputTokens: a.inputTokens + r.inputTokens,
      outputTokens: a.outputTokens + r.outputTokens,
      totalTokens: a.totalTokens + r.inputTokens + r.outputTokens,
    }), { calls: 0, inputTokens: 0, outputTokens: 0, totalTokens: 0 }),
  };
}
export function __resetUsageForTests() { totals.clear(); }
export default { recordUsage, usageSummary, estimateTokens };
