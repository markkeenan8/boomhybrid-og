import test from 'node:test';
import assert from 'node:assert/strict';
import { runPipeline, retry } from '../src/agent/orchestrator.js';
import { MonthlyBudget, scheduledRuns } from '../src/agent/schedule.js';
import { readFile } from 'node:fs/promises';

const samples = JSON.parse(await readFile(new URL('../samples/representative-content.json', import.meta.url), 'utf8'));
const policy = { unattendedEnabled: true, account: '@boomhybrid', route: 'buffer', maxPostsPerWeek: 4 };
function stateStore(existing = null) {
  const calls = [];
  return { calls, findByIdempotencyKey: async () => existing, start: async (run) => ({ id: run.idempotencyKey }), finish: async (...args) => calls.push(['finish', ...args]), fail: async (...args) => calls.push(['fail', ...args]) };
}
function mockServices(calls) {
  return Object.fromEntries(['renderer', 'telegram', 'buffer', 'instagram', 'analytics'].map((name) => [name, name === 'renderer'
    ? { render: async () => { calls.push(name); return { asset: 'mock://image' }; } }
    : name === 'telegram'
      ? { notify: async () => calls.push(name) }
      : name === 'buffer'
        ? { enqueue: async () => { calls.push(name); return { providerPostId: 'mock-post-001' }; } }
        : name === 'instagram'
          ? { verify: async () => { calls.push(name); return { status: 'published' }; } }
          : { collect: async () => { calls.push(name); return { reach: 10 }; } }]));
}

test('scheduled execution evaluates the approved weekday and time', () => {
  assert.equal(scheduledRuns({ now: new Date('2026-01-05T09:00:00Z'), allowedDays: [1], hour: 9, minute: 0 }), true);
  assert.equal(scheduledRuns({ now: new Date('2026-01-05T10:00:00Z'), allowedDays: [1], hour: 9, minute: 0 }), false);
});

test('dry run validates and plans every stage without calling integrations', async () => {
  const state = stateStore();
  const calls = [];
  const result = await runPipeline({ content: samples[0], services: mockServices(calls), state, policy, dryRun: true });
  assert.equal(result.status, 'dry_run');
  assert.equal(calls.length, 0);
  assert.ok(result.plan.includes('verify_instagram'));
});

test('sandbox end-to-end passes renderer, Telegram, Buffer, publish verification and analytics', async () => {
  const state = stateStore();
  const calls = [];
  const budget = new MonthlyBudget({ limit: 1 });
  const result = await runPipeline({ content: samples[0], services: mockServices(calls), state, policy, dryRun: false, budget });
  assert.equal(result.status, 'published');
  assert.deepEqual(calls, ['renderer', 'telegram', 'buffer', 'instagram', 'analytics']);
  assert.equal(budget.used, 1);
});

test('emergency stop, policy limit, duplicate and budget fail closed', async () => {
  const base = { content: samples[0], services: mockServices([]), state: stateStore(), policy };
  assert.equal((await runPipeline({ ...base, emergencyStop: true })).status, 'stopped');
  assert.equal((await runPipeline({ ...base, weekPostCount: 4 })).status, 'held');
  assert.equal((await runPipeline({ ...base, state: stateStore({ status: 'published' }) })).status, 'duplicate_prevented');
  assert.equal((await runPipeline({ ...base, dryRun: false, budget: new MonthlyBudget({ limit: 0 }) })).status, 'held');
});

test('retry repeats transient failures, not permanent failures', async () => {
  let count = 0;
  const result = await retry(async () => { count++; if (count < 3) throw { status: 503 }; return 'ok'; });
  assert.equal(result, 'ok');
  assert.equal(count, 3);
  count = 0;
  await assert.rejects(() => retry(async () => { count++; throw { status: 400 }; }));
  assert.equal(count, 1);
});
