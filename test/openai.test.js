import test from 'node:test';
import assert from 'node:assert/strict';
import { createOpenAIProvider } from '../src/providers/openai.js';

test('OpenAI adapter sends structured JSON request and returns content and usage', async () => {
  let request;
  const provider = createOpenAIProvider({
    apiKey: 'test-secret', model: 'test-model',
    fetchImpl: async (url, options) => {
      request = { url, options };
      return { ok: true, headers: { get: () => 'req_123' }, json: async () => ({ choices: [{ message: { content: '{"ok":true}' } }], usage: { prompt_tokens: 10, completion_tokens: 4, total_tokens: 14 } }) };
    },
  });
  const response = await provider.generate({ prompt: 'Return JSON', responseFormat: 'json_object' });
  assert.equal(request.url, 'https://api.openai.com/v1/chat/completions');
  assert.equal(request.options.headers.Authorization, 'Bearer test-secret');
  assert.equal(JSON.parse(request.options.body).response_format.type, 'json_object');
  assert.equal(response.text, '{"ok":true}');
  assert.equal(response.usage.total_tokens, 14);
  assert.equal(response.requestId, 'req_123');
});

test('OpenAI adapter requires explicit model and API key configuration', () => {
  assert.throws(() => createOpenAIProvider({ apiKey: '', model: 'm' }), /OPENAI_API_KEY/);
  assert.throws(() => createOpenAIProvider({ apiKey: 'secret', model: '' }), /OPENAI_MODEL/);
});

test('OpenAI adapter classifies transient errors without exposing provider error text', async () => {
  const provider = createOpenAIProvider({ apiKey: 'test-secret', model: 'test-model', fetchImpl: async () => ({ ok: false, status: 429, json: async () => ({ error: { code: 'rate_limit', message: 'sensitive provider detail' } }) }) });
  await assert.rejects(() => provider.generate({ prompt: 'x' }), (error) => {
    assert.equal(error.status, 429);
    assert.equal(error.retryable, true);
    assert.doesNotMatch(error.message, /sensitive provider detail|test-secret/);
    return true;
  });
});
