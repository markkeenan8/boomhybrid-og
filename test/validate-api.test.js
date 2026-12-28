import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import handler from '../api/validate.js';

const samples = JSON.parse(await readFile(new URL('../samples/representative-content.json', import.meta.url), 'utf8'));

function request({ method = 'POST', key = 'test-secret', body } = {}) {
  const response = {
    headers: {}, statusCode: 200, payload: undefined,
    setHeader(name, value) { this.headers[name] = value; },
    status(code) { this.statusCode = code; return this; },
    json(value) { this.payload = value; return this; },
  };
  handler({ method, headers: key === null ? {} : { 'x-boom-validator-key': key }, body }, response);
  return response;
}

test('protected validation API returns formatted image text for valid content', () => {
  process.env.BOOM_VALIDATOR_SECRET = 'test-secret';
  const response = request({ body: samples.find((item) => item.content_type === 'strength') });
  assert.equal(response.statusCode, 200);
  assert.equal(response.payload.valid, true);
  assert.ok(response.payload.image_text.length <= 250);
  assert.equal(response.payload.content.content_type, 'strength');
});

test('validation API rejects invalid content and unauthorized requests', () => {
  process.env.BOOM_VALIDATOR_SECRET = 'test-secret';
  const invalid = structuredClone(samples.find((item) => item.content_type === 'strength'));
  invalid.workout.exercises[0].name = 'unknown exercise';
  assert.equal(request({ body: invalid }).statusCode, 422);
  assert.equal(request({ key: 'wrong', body: invalid }).statusCode, 401);
});

test('validation API enforces method and configuration', () => {
  process.env.BOOM_VALIDATOR_SECRET = 'test-secret';
  const method = request({ method: 'GET' });
  assert.equal(method.statusCode, 405);
  assert.equal(method.headers.Allow, 'POST');
  delete process.env.BOOM_VALIDATOR_SECRET;
  assert.equal(request({ body: {} }).statusCode, 503);
  process.env.BOOM_VALIDATOR_SECRET = 'test-secret';
});
