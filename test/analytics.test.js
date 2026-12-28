import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeSnapshot, buildWeeklyReport, evaluateExperiment, establishBaseline, formatWeeklyReport } from '../src/analytics/performance.js';
import { adjustSelectionWeights, chooseContentType } from '../src/analytics/selection.js';

function row(id, saves, type = 'strength', variant = 'control') {
  return normalizeSnapshot({ post_id: id, measured_at: '2026-01-08T12:00:00Z', window_days: 7, source: 'mock', metrics: { reach: 100, views: 140, likes: 12, comments: 2, saves, shares: 1, profile_visits: 5, follows: 1 }, attribution: { content_type: type, topic: type, format: 'carousel', caption: 'Useful caption', hook: 'A clear hook', published_at: '2026-01-01T09:00:00Z', experiment_id: 'hook-test', variant } });
}

test('normalizes metrics, derives engagement rate and preserves post attribution', () => {
  const item = row('p1', 4);
  assert.equal(item.metrics.engagement_rate, 0.19);
  assert.equal(item.attribution.format, 'carousel');
  assert.equal(item.metrics.follows, 1);
});

test('reports insufficient data without declaring winners', () => {
  const report = buildWeeklyReport({ snapshots: [row('p1', 5)], posts: [], periodStart: '2026-01-01', periodEnd: '2026-01-09' });
  assert.equal(report.comparable_posts, 1);
  assert.equal(report.what_worked.length, 0);
  assert.equal(report.recommendations[0].kind, 'collect_more_data');
  assert.match(formatWeeklyReport(report), /Not reported: insufficient comparable observations/);
  assert.equal(establishBaseline([row('p1', 5)], { start: '2026-01-01', end: '2026-01-09' }).status, 'insufficient_data');
});

test('experiment requires minimum observations and labels results descriptive', () => {
  const exp = { id: 'hook-test', variable: 'hook', control: 'control', variant: 'variant', primary_metric: 'saves', window_days: 7 };
  assert.equal(evaluateExperiment([row('a', 1)], exp).status, 'insufficient_data');
  const rows = [...Array.from({ length: 5 }, (_, i) => row(`c${i}`, 2)), ...Array.from({ length: 5 }, (_, i) => row(`v${i}`, 5, 'strength', 'variant'))];
  assert.equal(evaluateExperiment(rows, exp).status, 'descriptive_only');
  assert.match(evaluateExperiment(rows, exp).conclusion, /does not establish causation/);
});

test('selection adjustments remain within approved types and bounded shift', () => {
  const next = adjustSelectionWeights({ weights: { strength: 0.5, education: 0.5 }, recommendation: { kind: 'bounded_selection', candidate: 'education' }, allowedTypes: ['strength', 'education'], maxShift: 0.5 });
  assert.equal(next.education, 0.6);
  assert.equal(chooseContentType(next, () => 0.99), 'education');
  const outside = adjustSelectionWeights({ weights: next, recommendation: { kind: 'bounded_selection', candidate: 'unknown' }, allowedTypes: ['strength', 'education'] });
  assert.deepEqual(outside, next);
});
