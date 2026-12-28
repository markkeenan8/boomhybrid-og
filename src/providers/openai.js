const DEFAULT_ENDPOINT = 'https://api.openai.com/v1/chat/completions';

/**
 * OpenAI Chat Completions adapter for the content engine.
 * No SDK or secret is bundled: provide secrets through the runtime environment
 * or an encrypted provider connection. This function makes a billable API call.
 */
export function createOpenAIProvider({
  apiKey = process.env.OPENAI_API_KEY,
  model = process.env.OPENAI_MODEL,
  fetchImpl = globalThis.fetch,
  endpoint = DEFAULT_ENDPOINT,
  timeoutMs = 30_000,
  maxCompletionTokens = 1600,
} = {}) {
  if (!apiKey) throw new Error('OPENAI_API_KEY is not configured.');
  if (!model) throw new Error('OPENAI_MODEL is not configured; select a model only after reviewing availability and cost.');
  if (typeof fetchImpl !== 'function') throw new TypeError('A fetch implementation is required.');

  return {
    async generate({ prompt, responseFormat = 'json_object' }) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const response = await fetchImpl(endpoint, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${apiKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            model,
            messages: [{ role: 'user', content: prompt }],
            response_format: responseFormat === 'json_object' ? { type: 'json_object' } : undefined,
            max_completion_tokens: maxCompletionTokens,
          }),
          signal: controller.signal,
        });
        const payload = await response.json().catch(() => null);
        if (!response.ok) {
          const error = new Error(`OpenAI request failed with HTTP ${response.status}.`);
          error.status = response.status;
          error.retryable = response.status === 429 || response.status >= 500;
          error.code = payload?.error?.code ?? 'OPENAI_REQUEST_FAILED';
          throw error;
        }
        const text = payload?.choices?.[0]?.message?.content;
        if (typeof text !== 'string' || !text.trim()) {
          throw Object.assign(new Error('OpenAI response did not contain message text.'), { code: 'OPENAI_EMPTY_RESPONSE' });
        }
        return { text, usage: sanitizeUsage(payload.usage), requestId: safeRequestId(response.headers?.get?.('x-request-id')) };
      } catch (error) {
        if (error.name === 'AbortError') throw Object.assign(new Error('OpenAI request timed out.'), { code: 'OPENAI_TIMEOUT', retryable: true });
        throw error;
      } finally {
        clearTimeout(timeout);
      }
    },
  };
}

function sanitizeUsage(usage) {
  if (!usage || typeof usage !== 'object') return null;
  return {
    input_tokens: Number.isFinite(usage.prompt_tokens) ? usage.prompt_tokens : null,
    output_tokens: Number.isFinite(usage.completion_tokens) ? usage.completion_tokens : null,
    total_tokens: Number.isFinite(usage.total_tokens) ? usage.total_tokens : null,
  };
}

function safeRequestId(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9_-]{1,128}$/.test(value) ? value : null;
}
