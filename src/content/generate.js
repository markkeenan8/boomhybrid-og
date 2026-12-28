import { assertValidContent, formatInstagramImageText, validateInstagramDraft } from './validate.js';
import { findDuplicate } from './similarity.js';
import { createHash } from 'node:crypto';
import { EXERCISE_CATALOG, WORKOUT_TEMPLATES } from './catalog.js';

const OUTPUT_CONTRACT = {
  content_type: 'strength|hybrid|hyrox|conditioning|endurance|education|challenge',
  topic: 'string',
  format: 'single_image|carousel|reel_script',
  image_title: 'short string for the first line of a single-image workout',
  image_points: ['short string; for single-image education content'],
  hook: 'string',
  caption: 'string; UK English; 40-80 words before 3-5 relevant hashtags; starts with hook; one CTA',
  cta: 'string',
  hashtags: ['string'],
  slides: [{ title: 'string', body: 'string' }],
  workout: {
    total_duration_minutes: 'integer',
    difficulty: 'beginner|intermediate|advanced',
    equipment: ['string'],
    exercises: [{ name: 'reviewed exercise name', sets: 'integer optional', reps: 'integer optional', reps_per_side: 'integer optional for unilateral movements', duration_seconds: 'integer optional', rest_seconds: 'integer optional', weight_kg: 'number optional' }],
  },
  challenge: { description: 'string' },
};

export function buildGenerationPrompt({ contentType, topic, format, recentSummaries = [] }) {
  const template = WORKOUT_TEMPLATES[contentType];
  const exactWorkoutNames = Object.keys(EXERCISE_CATALOG).join(', ');
  return [
    'Create one original BOOM Hybrid Instagram post using UK English and the JSON contract below.',
    'Return exactly one JSON object, no markdown or extra text. Include a structured workout for workout content; omit workout for education and challenge posts.',
    'For a single_image workout, image_title is line 1. image_points is not used. The renderer builds the workout text deterministically from the workout fields.',
    'Use a useful, specific opening hook that makes the training problem or benefit clear without promising a result. Start the caption with that exact hook.',
    'Write 40-80 words before the hashtags. Use one content-specific CTA: save a useful session/cue, share a partner session, or answer one easy genuine question. Do not repeat the same generic CTA on every type.',
    'Use 3-5 distinct, relevant hashtags. Avoid generic reach bait such as #fyp, #viral, or #instagood.',
    'Do not invent personal experience, user results, medical advice, injury prevention, or guaranteed outcomes. Avoid shame and fake urgency.',
    ...(template ? [`WORKOUT TEMPLATE for ${contentType}: ${template.minMinutes}-${template.maxMinutes} minutes; ${template.minExercises}-${template.maxExercises} movements. ${template.guidance}`] : []),
    ...(template ? [`Use only these exact reviewed movement names: ${exactWorkoutNames}. The equipment array must include the union of each movement's requirements: barbell back squat=barbell+rack; barbell deadlift/barbell Romanian deadlift=barbell; dumbbell Romanian deadlift=dumbbells; barbell bench press=barbell+bench; dumbbell bench press/dumbbell row=dumbbells+bench; goblet squat=dumbbell; kettlebell swing/kettlebell deadlift=kettlebell; barbell hip thrust=barbell+bench; bodyweight hip thrust=bench+clear floor space; hamstring walkout/push-up/plank/burpee broad jump/walking lunge=clear floor space; running=running space; rowing=rower; ski erg=ski erg; assault bike/assault bike intervals=air bike; sled push=sled+track; sled pull=sled+rope+track; wall ball=wall ball+target; box step-up=box; farmer carry=dumbbells or kettlebells+clear floor space; sit-up=exercise mat.`] : []),
    ...(template ? ['Use duration_seconds for timed work such as running, rowing, cycling, planks and carries. Use reps_per_side for dumbbell rows, walking lunges and box step-ups. Rep-based exercises need sets; repeated sets need explicit rest_seconds. Never describe a plank as one rep.'] : []),
    `Requested content_type: ${contentType}. Topic: ${topic}. Format: ${format}.`,
    `Recent content to avoid repeating: ${JSON.stringify(recentSummaries.slice(-30))}`,
    `JSON contract: ${JSON.stringify(OUTPUT_CONTRACT)}`,
  ].join('\n');
}

export async function generateContent({ provider, contentType, topic, format, history = [], now = new Date() }) {
  if (!provider || typeof provider.generate !== 'function') throw new TypeError('provider.generate is required.');
  const response = await provider.generate({
    prompt: buildGenerationPrompt({ contentType, topic, format, recentSummaries: history.map(summarize) }),
    responseFormat: 'json_object',
  });
  const raw = typeof response === 'string' ? response : response?.text;
  let content;
  try { content = JSON.parse(raw); } catch { throw Object.assign(new Error('Provider returned invalid JSON.'), { code: 'INVALID_MODEL_JSON' }); }
  assertValidContent(content);
  if (content.content_type !== contentType || content.format !== format) {
    throw Object.assign(new Error('Provider output does not match the requested content type and format.'), { code: 'GENERATION_CONTRACT_MISMATCH' });
  }
  const instagramValidation = validateInstagramDraft(content);
  if (!instagramValidation.valid) {
    throw Object.assign(new Error(`Instagram draft validation failed: ${instagramValidation.errors.join(' ')}`), {
      code: 'INSTAGRAM_DRAFT_VALIDATION_FAILED', details: instagramValidation.errors,
    });
  }
  if (format === 'single_image') content.image_text = formatInstagramImageText(content);
  const duplicate = findDuplicate(content, history);
  if (duplicate) throw Object.assign(new Error(`Generated content is too similar to prior content ${duplicate.id ?? '(unknown id)'}.`), { code: 'DUPLICATE_CONTENT', duplicateId: duplicate.id });
  return {
    ...content,
    id: content.id ?? `draft-${fingerprint(content).slice(0, 16)}`,
    generated_at: now.toISOString(),
    status: 'draft',
  };
}

function summarize(item) {
  return { content_type: item.content_type, topic: item.topic, hook: item.hook, caption: item.caption, workout: item.workout?.exercises?.map((x) => x.name) };
}
function fingerprint(content) {
  return createHash('sha256').update(JSON.stringify(content)).digest('hex');
}
