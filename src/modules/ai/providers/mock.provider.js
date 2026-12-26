/**
 * mock.provider.js — deterministic offline provider.
 * Default when no API key is configured, so the gateway works (and is
 * testable) with zero keys and zero spend — same philosophy as the
 * mock payment gateway in Sprint 8. Output is clearly labelled mock.
 */
export function createMockProvider() {
  return {
    name: 'mock',
    model: 'mock-1',
    isConfigured: () => true,
    async complete({ prompt }) {
      const firstLine = String(prompt).split('\n').find(Boolean) || '';
      return {
        text: `[mock-ai] Draft generated offline. Based on: ${firstLine.slice(0, 160)}`,
        provider: 'mock',
        model: 'mock-1',
        usage: null,
      };
    },
  };
}
export default createMockProvider;
