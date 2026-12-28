import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { generateContent } from '../src/content/generate.js';
import { formatInstagramImageText, validateContent, validateInstagramDraft } from '../src/content/validate.js';
import { createRenderPlan } from '../src/content/render-plan.js';

const samples = JSON.parse(await readFile(new URL('../samples/representative-content.json', import.meta.url), 'utf8'));

test('representative outputs cover all requested content types and validate', () => {
  assert.deepEqual(new Set(samples.map((item) => item.content_type)), new Set(['strength', 'hybrid', 'hyrox', 'conditioning', 'endurance', 'education', 'challenge']));
  for (const sample of samples) assert.deepEqual(validateContent(sample), { valid: true, errors: [] }, sample.id);
});

test('carousel render plan preserves slide order and content', () => {
  const plan = createRenderPlan(samples.find((item) => item.id === 'sample-education-001'));
  assert.equal(plan.kind, 'carousel');
  assert.equal(plan.slides.length, 3);
  assert.equal(plan.slides[0].title, 'Start controlled');
});

test('rejects unknown exercises, contradictory dose and missing equipment', () => {
  const content = structuredClone(samples[0]);
  content.workout.exercises[0].name = 'mystery lift';
  content.workout.exercises[0].duration_seconds = 20;
  content.workout.equipment = [];
  const result = validateContent(content);
  assert.equal(result.valid, false);
  assert.ok(result.errors.some((error) => error.includes('reviewed exercise catalogue')));
  assert.ok(result.errors.some((error) => error.includes('reps_per_side')));
});

test('rejects implausible duration, repetitions, weights and difficulty', () => {
  const content = structuredClone(samples[0]);
  content.workout.total_duration_minutes = 5;
  content.workout.difficulty = 'elite';
  content.workout.exercises[0].reps = 0;
  content.workout.exercises[0].weight_kg = 900;
  assert.equal(validateContent(content).valid, false);
});

test('generation parses JSON, validates and blocks repeated posts', async () => {
  let prompt = '';
  const provider = { generate: async (request) => { prompt = request.prompt; return JSON.stringify(samples[0]); } };
  const generated = await generateContent({ provider, contentType: 'strength', topic: 'Strength basics', format: 'single_image', now: new Date('2026-01-01T09:00:00Z') });
  assert.equal(generated.status, 'draft');
  assert.match(prompt, /JSON contract/);
  await assert.rejects(() => generateContent({ provider, contentType: 'strength', topic: 'Strength basics', format: 'single_image', history: [samples[0]] }), { code: 'DUPLICATE_CONTENT' });
  await assert.rejects(() => generateContent({ provider: { generate: async () => 'not json' }, contentType: 'strength', topic: 'x', format: 'single_image' }), { code: 'INVALID_MODEL_JSON' });
  await assert.rejects(() => generateContent({ provider, contentType: 'hybrid', topic: 'Strength basics', format: 'single_image' }), { code: 'GENERATION_CONTRACT_MISMATCH' });
});

test('carousel and caption bounds are enforced', () => {
  const content = structuredClone(samples.find((item) => item.content_type === 'education'));
  content.slides = [{ title: 'Only one', body: 'Not enough slides' }];
  content.caption = 'x'.repeat(2201);
  assert.equal(validateContent(content).valid, false);
});

test('Instagram single-image workout gets deterministic layout and passes the content gate', () => {
  const content = structuredClone(samples.find((item) => item.content_type === 'strength'));
  const result = validateInstagramDraft(content);
  assert.deepEqual(result, { valid: true, errors: [] });
  const imageText = formatInstagramImageText(content);
  const lines = imageText.split('\n');
  assert.ok(imageText.length <= 250);
  assert.match(lines[0], /Strength:/);
  assert.match(lines[1], /35 min \| Gear:/);
  assert.equal(lines.length, content.workout.exercises.length + 2);
  assert.match(lines[2], /barbell bench press/);
  assert.match(lines[3], /barbell deadlift/);
});

test('Instagram gate rejects unstructured workouts, stacked hinges, and weak captions', () => {
  const legacyDraft = {
    content_type: 'strength', topic: 'Posterior chain', format: 'single_image', hook: 'Build your posterior chain.',
    caption: 'Build your posterior chain. Save this. #strength #fitness #training #hybrid #boom',
    cta: 'Save this.', hashtags: ['#strength', '#fitness', '#training', '#hybrid', '#boom'],
    image_title: 'Posterior chain', image_text: 'Deadlift x6\nRomanian deadlift x10',
  };
  const legacyResult = validateInstagramDraft(legacyDraft);
  assert.equal(legacyResult.valid, false);
  assert.ok(legacyResult.errors.some((error) => error.includes('Workout content needs a workout object')));

  const unsafe = structuredClone(samples.find((item) => item.content_type === 'strength'));
  unsafe.workout.exercises = [
    { name: 'barbell deadlift', sets: 3, reps: 6, rest_seconds: 120 },
    { name: 'barbell romanian deadlift', sets: 3, reps: 8, rest_seconds: 90 },
  ];
  unsafe.workout.equipment = ['barbell'];
  const unsafeResult = validateInstagramDraft(unsafe);
  assert.equal(unsafeResult.valid, false);
  assert.ok(unsafeResult.errors.some((error) => error.includes('at most 1 hinge/deadlift')));
  assert.ok(unsafeResult.errors.some((error) => error.includes('at least 120 seconds')));
});

test('validator rejects the latest Make draft when gear or time-based dosing is missing', () => {
  const draft = {
    content_type: 'strength', topic: 'Bracing on the back squat', format: 'single_image',
    image_title: 'Brace Before You Bend', hook: 'Brace before you unrack, not halfway down the squat.',
    caption: 'Brace before you unrack, not halfway down the squat. Take a big breath into your belly, lightly tighten your midsection against your belt line, then begin the descent with air already locked in. Reaching depth and finding you have no tension usually traces back to breathing too late. Build the habit on your warm-up sets so it holds under load. Save this session for your next lower-body day. #StrengthTraining #SquatTips #BoomHybrid #HybridAthlete',
    cta: 'Save this session for your next lower-body day.',
    hashtags: ['#StrengthTraining', '#SquatTips', '#BoomHybrid', '#HybridAthlete'],
    workout: { total_duration_minutes: 40, difficulty: 'intermediate', equipment: ['barbell', 'dumbbells', 'kettlebell'], exercises: [
      { name: 'barbell back squat', sets: 4, reps: 6, rest_seconds: 150 },
      { name: 'dumbbell romanian deadlift', sets: 3, reps: 10, rest_seconds: 90 },
      { name: 'walking lunge', sets: 3, reps: 12, rest_seconds: 75 },
      { name: 'plank', sets: 3, reps: 1, rest_seconds: 60 },
    ] },
  };
  const errors = validateInstagramDraft(draft).errors;
  assert.ok(errors.some((error) => error.includes('requires equipment listed as "rack"')));
  assert.ok(errors.some((error) => error.includes('clear floor space')));
  assert.ok(errors.some((error) => error.includes('should use duration_seconds')));
  assert.ok(errors.some((error) => error.includes('reps_per_side')));
});
