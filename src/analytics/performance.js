export const METRIC_FIELDS = Object.freeze([
  'reach', 'views', 'likes', 'comments', 'saves', 'shares', 'profile_visits', 'follows',
]);

export function normalizeSnapshot(input) {
  if (!input?.post_id || !input?.measured_at || !Number.isInteger(input?.window_days) || input.window_days < 1) {
    throw new TypeError('Snapshot needs post_id, measured_at and a positive integer window_days.');
  }
  const metrics = {};
  for (const field of METRIC_FIELDS) {
    const value = input.metrics?.[field];
    if (value !== undefined && value !== null && (!Number.isFinite(value) || value < 0)) {
      throw new TypeError(`${field} must be a non-negative number or null.`);
    }
    metrics[field] = value ?? null;
  }
  const reach = metrics.reach;
  const engagement = [metrics.likes, metrics.comments, metrics.saves, metrics.shares].every(Number.isFinite)
    ? metrics.likes + metrics.comments + metrics.saves + metrics.shares
    : null;
  metrics.engagement_rate = reach > 0 && engagement !== null ? engagement / reach : null;
  return {
    post_id: input.post_id,
    measured_at: new Date(input.measured_at).toISOString(),
    window_days: input.window_days,
    metrics,
    attribution: {
      content_type: input.attribution?.content_type ?? null,
      topic: input.attribution?.topic ?? null,
      format: input.attribution?.format ?? null,
      caption: input.attribution?.caption ?? null,
      hook: input.attribution?.hook ?? null,
      published_at: input.attribution?.published_at ?? null,
      experiment_id: input.attribution?.experiment_id ?? null,
      variant: input.attribution?.variant ?? null,
    },
    source: input.source ?? 'unknown',
  };
}

export function aggregate(snapshots, field, windowDays = 7) {
  const selected = snapshots.filter((row) => row.window_days === windowDays && Number.isFinite(row.metrics[field]));
  if (!selected.length) return { n: 0, mean: null, median: null };
  const values = selected.map((row) => row.metrics[field]).sort((a, b) => a - b);
  const middle = Math.floor(values.length / 2);
  const median = values.length % 2 ? values[middle] : (values[middle - 1] + values[middle]) / 2;
  return { n: values.length, mean: values.reduce((sum, value) => sum + value, 0) / values.length, median };
}

export function establishBaseline(snapshots, { start, end, windowDays = 7 }) {
  const rows = snapshots.filter((row) => row.measured_at >= start && row.measured_at <= end && row.window_days === windowDays);
  return {
    period: { start, end },
    window_days: windowDays,
    post_count: rows.length,
    metrics: Object.fromEntries(['reach', 'views', 'likes', 'comments', 'saves', 'shares', 'profile_visits', 'follows', 'engagement_rate'].map((field) => [field, aggregate(rows, field, windowDays)])),
    status: rows.length >= 5 ? 'usable_comparison_baseline' : 'insufficient_data',
    source_gaps: [...new Set(rows.filter((row) => row.source === 'unknown').map((row) => row.post_id))],
  };
}

export function evaluateExperiment(snapshots, experiment) {
  if (!experiment?.id || !experiment.variable || !experiment.control || !experiment.variant) {
    throw new TypeError('Experiment requires id, one variable, control and variant labels.');
  }
  const metric = experiment.primary_metric ?? 'saves';
  const windowDays = experiment.window_days ?? 7;
  const rows = snapshots.filter((x) => x.attribution.experiment_id === experiment.id && x.window_days === windowDays);
  const control = aggregate(rows.filter((x) => x.attribution.variant === experiment.control), metric, windowDays);
  const variant = aggregate(rows.filter((x) => x.attribution.variant === experiment.variant), metric, windowDays);
  if (control.n < 5 || variant.n < 5) return { status: 'insufficient_data', metric, window_days: windowDays, control, variant, conclusion: 'No performance conclusion: at least five posts per arm are required.' };
  return {
    status: 'descriptive_only', metric, window_days: windowDays, control, variant,
    relative_change: control.mean === 0 ? null : (variant.mean - control.mean) / control.mean,
    conclusion: 'Observed difference is descriptive and does not establish causation.',
  };
}

export function buildWeeklyReport({ snapshots, posts, periodStart, periodEnd, experiments = [], minimumPosts = 5 }) {
  const rows = snapshots.filter((row) => row.measured_at >= periodStart && row.measured_at <= periodEnd && row.window_days === 7);
  const postById = new Map(posts.map((post) => [post.id, post]));
  const enriched = rows.map((row) => ({ ...row, post: postById.get(row.post_id) ?? {} }));
  const metrics = Object.fromEntries(['reach', 'views', 'saves', 'shares', 'comments', 'profile_visits', 'follows', 'engagement_rate'].map((field) => [field, aggregate(rows, field, 7)]));
  const sufficient = rows.length >= minimumPosts;
  const recommendations = sufficient
    ? makeRecommendations(enriched, metrics)
    : [{ kind: 'collect_more_data', message: `Only ${rows.length} comparable posts are available; continue the current bounded experiment without declaring a winner.` }];
  return {
    period: { start: periodStart, end: periodEnd },
    data_source: [...new Set(rows.map((row) => row.source))],
    comparable_posts: rows.length,
    metrics,
    what_worked: sufficient ? ranked(enriched, 'saves').slice(0, 3).map((row) => labelPost(row, 'saves')) : [],
    what_did_not: sufficient ? ranked(enriched, 'reach').slice(0, 3).map((row) => labelPost(row, 'reach')).reverse() : [],
    experiments: experiments.map((experiment) => evaluateExperiment(snapshots, experiment)),
    recommendations,
    caveat: sufficient ? 'Associations are descriptive; format, topic, timing and audience differences may confound comparisons.' : 'Insufficient data for performance conclusions.',
  };
}

export function formatWeeklyReport(report) {
  const metricLines = Object.entries(report.metrics).map(([name, value]) => `- ${name}: ${value.n ? `${value.mean.toFixed(name === 'engagement_rate' ? 3 : 1)} mean; median ${value.median.toFixed(name === 'engagement_rate' ? 3 : 1)} (n=${value.n})` : 'unavailable'}`);
  const itemLines = (items) => items.length ? items.map((item) => `- ${item.post_id}: ${item.topic ?? 'topic unavailable'}; ${item.metric} ${item.value}`).join('\n') : '- Not reported: insufficient comparable observations.';
  return [
    `# BOOM Hybrid weekly performance report`,
    `Period: ${report.period.start} to ${report.period.end}`,
    `Comparable posts: ${report.comparable_posts}; data source(s): ${report.data_source.join(', ') || 'none'}`,
    '', '## Metrics', ...metricLines, '', '## What worked (observed)', itemLines(report.what_worked), '', '## What did not (lowest observed reach)', itemLines(report.what_did_not), '',
    '## Experiments', ...(report.experiments.length ? report.experiments.map((item) => `- ${item.status}: ${item.metric}, ${item.conclusion}`) : ['- No completed experiment comparison.']),
    '', '## Next test', ...report.recommendations.map((item) => `- ${item.message}`), '', `Caveat: ${report.caveat}`,
  ].join('\n');
}

function ranked(rows, field) { return [...rows].filter((row) => Number.isFinite(row.metrics[field])).sort((a, b) => b.metrics[field] - a.metrics[field]); }
function labelPost(row, field) { return { post_id: row.post_id, content_type: row.attribution.content_type, topic: row.attribution.topic, format: row.attribution.format, hook: row.attribution.hook, metric: field, value: row.metrics[field] }; }
function makeRecommendations(rows, metrics) {
  const byType = new Map();
  for (const row of rows) {
    const key = row.attribution.content_type ?? 'unknown';
    const group = byType.get(key) ?? [];
    group.push(row);
    byType.set(key, group);
  }
  const means = [...byType.entries()].map(([contentType, group]) => ({ contentType, n: group.length, saves: aggregate(group, 'saves', 7).mean })).filter((x) => x.n >= 5 && x.saves !== null).sort((a, b) => b.saves - a.saves);
  if (means.length < 2) return [{ kind: 'continue_experiment', message: 'Keep testing one variable at a time; there are not enough comparable content-type cohorts to shift selection.' }];
  return [{ kind: 'bounded_selection', message: `In the observed sample, ${means[0].contentType} has the highest mean saves (${means[0].saves.toFixed(1)} across ${means[0].n} posts). Test this signal in a controlled next cohort; do not treat it as causal.`, candidate: means[0].contentType }];
}
