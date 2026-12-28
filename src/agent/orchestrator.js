import { assertValidContent } from '../content/validate.js';
import { createRenderPlan } from '../content/render-plan.js';

export async function runPipeline({ content, services, state, dryRun = true, emergencyStop = false, policy, weekPostCount = 0, budget }) {
  if (emergencyStop) return { status: 'stopped', reason: 'Emergency stop is active.' };
  assertValidContent(content);
  if (!policy?.unattendedEnabled || policy.account !== '@boomhybrid' || policy.route !== 'buffer') {
    return { status: 'held', reason: 'Publishing is outside the configured unattended policy.' };
  }
  if (weekPostCount >= (policy.maxPostsPerWeek ?? 4)) return { status: 'held', reason: 'Weekly publishing limit reached.' };
  if (!contentAllowed(content)) return { status: 'held', reason: 'Content requires human review under policy.' };
  const idempotencyKey = `boom-${content.id}`;
  const existing = await state.findByIdempotencyKey(idempotencyKey);
  if (existing) return { status: 'duplicate_prevented', idempotency_key: idempotencyKey, existing_status: existing.status };
  if (dryRun) return { status: 'dry_run', idempotency_key: idempotencyKey, plan: ['validate', 'render', 'telegram_notify', 'buffer_queue', 'verify_instagram', 'collect_analytics'] };
  if (!budget?.canSpend?.(1)) return { status: 'held', reason: 'Approved API budget exhausted.' };

  const required = ['renderer', 'telegram', 'buffer', 'instagram', 'analytics'];
  for (const name of required) if (!services?.[name]) throw new TypeError(`Missing ${name} service adapter.`);
  const run = await state.start({ idempotencyKey, contentId: content.id, status: 'running' });
  try {
    const render = await retry(() => services.renderer.render(createRenderPlan(content), { idempotencyKey }));
    await retry(() => services.telegram.notify({ content, render, idempotencyKey }));
    const queued = await retry(() => services.buffer.enqueue({ content, render, idempotencyKey }));
    const publication = await retry(() => services.instagram.verify({ providerPostId: queued.providerPostId, idempotencyKey }));
    const analytics = await retry(() => services.analytics.collect({ providerPostId: queued.providerPostId, content, idempotencyKey }));
    const result = { status: publication.status === 'published' ? 'published' : 'queued', idempotency_key: idempotencyKey, provider_post_id: queued.providerPostId, publication, analytics };
    await state.finish(run.id, result);
    budget.record?.(1);
    return result;
  } catch (error) {
    await state.fail(run.id, { code: error.code ?? 'PIPELINE_FAILED', message: redact(error.message) });
    throw error;
  }
}

export async function retry(operation, { attempts = 3 } = {}) {
  let lastError;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try { return await operation(); } catch (error) {
      lastError = error;
      const status = error.status ?? error.response?.status;
      const transient = error.retryable === true || status === 429 || status >= 500;
      if (!transient || attempt === attempts) throw error;
    }
  }
  throw lastError;
}

function contentAllowed(content) {
  const text = `${content.caption} ${content.hook} ${content.topic}`.toLowerCase();
  const sensitive = /injur|medical|diagnos|rehab|testimonial|before and after|guarantee/.test(text);
  return !sensitive && !content.third_party_people && !content.rights_uncertain && !content.validation_ambiguous;
}
function redact(message = '') { return String(message).replace(/(?:bearer\s+)?[a-z0-9_-]{24,}/gi, '[REDACTED]').slice(0, 300); }
