import {
  CONTENT_TYPES, DIFFICULTIES, EXERCISE_CATALOG, EXERCISE_PATTERNS,
  FORMATS, HIGH_FATIGUE_EXERCISES, TIME_BASED_EXERCISES, UNILATERAL_EXERCISES,
  WORKOUT_TEMPLATES, WORKOUT_TYPES,
} from './catalog.js';

const isText = (value) => typeof value === 'string' && value.trim().length > 0;
const isInt = (value) => Number.isInteger(value);

export function validateContent(content) {
  const errors = [];
  if (!content || typeof content !== 'object' || Array.isArray(content)) {
    return { valid: false, errors: ['Content must be a JSON object.'] };
  }
  for (const key of ['content_type', 'topic', 'format', 'hook', 'caption', 'cta']) {
    if (!isText(content[key])) errors.push(`${key} must be a non-empty string.`);
  }
  if (!CONTENT_TYPES.includes(content.content_type)) errors.push('Unsupported content_type.');
  if (!FORMATS.includes(content.format)) errors.push('Unsupported format.');
  if (isText(content.caption) && content.caption.length > 2200) errors.push('caption exceeds 2,200 characters.');
  if (Array.isArray(content.hashtags) && content.hashtags.length > 10) errors.push('Use no more than 10 hashtags.');

  if (content.format === 'carousel') {
    if (!Array.isArray(content.slides) || content.slides.length < 2 || content.slides.length > 10) {
      errors.push('Carousel content needs 2 to 10 slides.');
    } else {
      content.slides.forEach((slide, index) => {
        if (!isText(slide?.title) || !isText(slide?.body)) errors.push(`Slide ${index + 1} needs a title and body.`);
        if (isText(slide?.body) && slide.body.length > 500) errors.push(`Slide ${index + 1} body is too long.`);
      });
    }
  }

  if (WORKOUT_TYPES.includes(content.content_type)) validateWorkout(content.workout, errors, content.content_type);
  if (content.content_type === 'challenge' && !isText(content.challenge?.description)) {
    errors.push('Challenge content needs a clear challenge.description.');
  }
  return { valid: errors.length === 0, errors };
}

function validateWorkout(workout, errors, contentType) {
  if (!workout || typeof workout !== 'object') {
    errors.push('Workout content needs a workout object.');
    return;
  }
  const template = WORKOUT_TEMPLATES[contentType];
  if (!isInt(workout.total_duration_minutes) || workout.total_duration_minutes < template.minMinutes || workout.total_duration_minutes > template.maxMinutes) {
    errors.push(`${contentType} duration must be an integer from ${template.minMinutes} to ${template.maxMinutes} minutes.`);
  }
  if (!DIFFICULTIES.includes(workout.difficulty)) errors.push('Workout difficulty must be beginner, intermediate, or advanced.');
  if (!Array.isArray(workout.equipment) || workout.equipment.some((item) => !isText(item))) errors.push('Workout equipment must be an array of non-empty strings.');
  if (!Array.isArray(workout.exercises) || workout.exercises.length < template.minExercises || workout.exercises.length > template.maxExercises) {
    errors.push(`${contentType} template needs ${template.minExercises} to ${template.maxExercises} exercises.`);
    return;
  }

  const exerciseNames = [];
  const patterns = [];
  let plannedSeconds = 0;
  for (const [index, exercise] of workout.exercises.entries()) {
    const label = `Exercise ${index + 1}`;
    const name = typeof exercise?.name === 'string' ? exercise.name.trim().toLowerCase() : '';
    const equipment = EXERCISE_CATALOG[name];
    if (!equipment) errors.push(`${label} is not in the reviewed exercise catalogue.`);
    else exerciseNames.push(name);
    const pattern = EXERCISE_PATTERNS[name];
    if (pattern) patterns.push(pattern);
    else if (equipment) errors.push(`${label} is missing a reviewed movement-pattern classification.`);
    if (equipment && Array.isArray(workout.equipment)) {
      for (const item of equipment) {
        const provided = workout.equipment.some((x) => typeof x === 'string' && x.toLowerCase() === item.toLowerCase());
        if (!provided) errors.push(`${label} requires equipment listed as "${item}".`);
      }
    }
    const hasReps = isInt(exercise?.reps) && exercise.reps > 0;
    const hasRepsPerSide = isInt(exercise?.reps_per_side) && exercise.reps_per_side > 0;
    const hasDuration = isInt(exercise?.duration_seconds) && exercise.duration_seconds > 0;
    if (exercise?.reps !== undefined && (!isInt(exercise.reps) || exercise.reps < 1 || exercise.reps > 100)) {
      errors.push(`${label} reps must be an integer from 1 to 100.`);
    }
    if (exercise?.duration_seconds !== undefined && (!isInt(exercise.duration_seconds) || exercise.duration_seconds < 1 || exercise.duration_seconds > 3600)) {
      errors.push(`${label} duration_seconds must be from 1 to 3,600.`);
    }
    if (exercise?.reps_per_side !== undefined && (!isInt(exercise.reps_per_side) || exercise.reps_per_side < 1 || exercise.reps_per_side > 100)) {
      errors.push(`${label} reps_per_side must be an integer from 1 to 100.`);
    }
    if (Number(hasReps) + Number(hasRepsPerSide) + Number(hasDuration) !== 1) errors.push(`${label} must specify either reps, reps_per_side, or duration_seconds.`);
    if ((hasReps || hasRepsPerSide) && !isInt(exercise?.sets)) errors.push(`${label} with repetitions must specify sets.`);
    if (TIME_BASED_EXERCISES.includes(name) && (hasReps || hasRepsPerSide)) errors.push(`${label} should use duration_seconds, not repetitions.`);
    if (UNILATERAL_EXERCISES.includes(name) && hasReps && !hasRepsPerSide) errors.push(`${label} must use reps_per_side so both sides are clear.`);
    if (exercise?.sets !== undefined && (!isInt(exercise.sets) || exercise.sets < 1 || exercise.sets > 10)) {
      errors.push(`${label} sets must be an integer from 1 to 10.`);
    }
    if (exercise?.rest_seconds !== undefined && (!isInt(exercise.rest_seconds) || exercise.rest_seconds < 0 || exercise.rest_seconds > 600)) {
      errors.push(`${label} rest_seconds must be from 0 to 600.`);
    }
    if ((exercise?.sets ?? 1) > 1 && contentType !== 'endurance' && !isInt(exercise?.rest_seconds)) {
      errors.push(`${label} with repeated sets or intervals must specify rest_seconds.`);
    }
    if (['barbell back squat', 'barbell deadlift', 'barbell bench press', 'barbell romanian deadlift'].includes(name)
      && (exercise?.sets ?? 1) >= 3 && (exercise?.reps ?? 99) <= 8 && (exercise?.rest_seconds ?? 0) < 120) {
      errors.push(`${label} is a challenging compound lift and needs at least 120 seconds of rest.`);
    }
    if (exercise?.weight_kg !== undefined && (typeof exercise.weight_kg !== 'number' || exercise.weight_kg < 0 || exercise.weight_kg > 500)) {
      errors.push(`${label} weight_kg must be a number from 0 to 500.`);
    }
    if (exercise?.weight_kg !== undefined && exercise.weight_kg > 0 && !/barbell|dumbbell|goblet squat|kettlebell|sled|wall ball/.test(name)) {
      errors.push(`${label} cannot have an explicit weight with this exercise name.`);
    }
    const sets = exercise?.sets ?? 1;
    plannedSeconds += (hasDuration ? exercise.duration_seconds : ((exercise.reps ?? exercise.reps_per_side ?? 0) * 4)) * sets;
    plannedSeconds += (exercise?.rest_seconds ?? 0) * Math.max(0, sets - 1);
  }
  if (new Set(exerciseNames).size !== exerciseNames.length) errors.push('Do not repeat the same exercise within a workout.');
  if (patterns.length && new Set(patterns).size < template.minPatterns) errors.push(`${contentType} template needs at least ${template.minPatterns} distinct movement patterns.`);
  const hinges = exerciseNames.filter((name) => EXERCISE_PATTERNS[name] === 'hinge').length;
  if (hinges > template.maxHinges) errors.push(`${contentType} template allows at most ${template.maxHinges} hinge/deadlift movement${template.maxHinges === 1 ? '' : 's'}.`);
  for (const pattern of new Set(patterns)) {
    if (patterns.filter((item) => item === pattern).length > 2) errors.push(`Too many exercises use the same ${pattern} movement pattern.`);
  }
  const highFatigueCount = exerciseNames.filter((name) => HIGH_FATIGUE_EXERCISES.includes(name)).length;
  if (highFatigueCount > template.maxHighFatigue) errors.push(`${contentType} template allows at most ${template.maxHighFatigue} high-fatigue exercises.`);
  if (contentType === 'hybrid' && (!patterns.includes('engine') || !patterns.some((pattern) => ['squat', 'hinge', 'push', 'pull', 'single_leg'].includes(pattern)))) {
    errors.push('Hybrid sessions need both an engine movement and a strength movement.');
  }
  if (contentType === 'hyrox' && (!patterns.includes('engine') || !patterns.includes('station'))) {
    errors.push('HYROX sessions need an engine movement and a functional station.');
  }
  if (contentType === 'endurance' && !patterns.includes('engine')) errors.push('Endurance sessions need a recognised engine movement.');
  const duration = workout.total_duration_minutes;
  if (plannedSeconds > duration * 60 * 1.5) errors.push('Prescribed exercise and rest volume is inconsistent with the stated duration.');
  if (plannedSeconds < duration * 60 * 0.15) errors.push('Prescribed work is too sparse for the stated duration; add sensible pacing/rest structure.');
  if (workout.difficulty === 'beginner' && workout.exercises.some((x) => (x.weight_kg ?? 0) > 100)) {
    errors.push('Explicit loads above 100 kg are not suitable for beginner-default content.');
  }
}

export function formatWorkoutImageText(content) {
  const workout = content?.workout;
  const title = content?.image_title ?? content?.topic;
  if (!isText(title) || !workout || !Array.isArray(workout.exercises)) {
    throw new TypeError('A workout image needs image_title (or topic) and a structured workout.');
  }
  const equipment = workout.equipment?.length ? workout.equipment.join(' + ') : 'bodyweight';
  const lines = [title.trim(), `${workout.total_duration_minutes} min | Gear: ${equipment}`];
  for (const exercise of workout.exercises) {
    const sets = exercise.sets ?? 1;
    const dose = exercise.reps !== undefined || exercise.reps_per_side !== undefined
      ? `${sets > 1 ? `${sets} x ` : ''}${exercise.reps_per_side ?? exercise.reps} ${exercise.reps_per_side !== undefined ? 'reps/side' : 'reps'}`
      : `${sets > 1 ? `${sets} x ` : ''}${exercise.duration_seconds}s`;
    const rest = exercise.rest_seconds ? `, rest ${exercise.rest_seconds}s` : '';
    lines.push(`${exercise.name}: ${dose}${rest}`);
  }
  return lines.join('\n');
}

export function formatInstagramImageText(content) {
  if (WORKOUT_TYPES.includes(content?.content_type)) return formatWorkoutImageText(content);
  const title = content?.image_title;
  let points = content?.image_points;
  if (content?.content_type === 'challenge' && !Array.isArray(points)) {
    points = [content.challenge?.description];
  }
  if (!isText(title) || !Array.isArray(points) || points.length < 1 || points.some((point) => !isText(point))) {
    throw new TypeError('A single-image post needs image_title and one or more image_points.');
  }
  return [title.trim(), ...points.map((point) => point.trim())].join('\n');
}

export function validateInstagramDraft(content) {
  const base = validateContent(content);
  const errors = [...base.errors];
  if (content?.format === 'single_image') {
    if (!isText(content?.image_title)) errors.push('image_title must be a non-empty string.');
    let imageText;
    try { imageText = formatInstagramImageText(content); } catch (error) { errors.push(error.message); }
    if (imageText && imageText.length > 250) errors.push('Rendered image_text exceeds 250 characters.');
    if (imageText?.split('\n').some((line) => !line.trim())) errors.push('Image text cannot contain blank lines.');
  }
  const caption = typeof content?.caption === 'string' ? content.caption : '';
  const tags = caption.match(/#[\p{L}\p{N}_]+/gu) ?? [];
  if (tags.length < 3 || tags.length > 5) errors.push('Instagram captions need 3 to 5 relevant hashtags.');
  if (!Array.isArray(content?.hashtags) || content.hashtags.length < 3 || content.hashtags.length > 5) {
    errors.push('hashtags must contain 3 to 5 relevant hashtags.');
  } else if (tags.length !== content.hashtags.length || tags.some((tag, index) => tag.toLowerCase() !== content.hashtags[index]?.toLowerCase())) {
    errors.push('Caption hashtags must match the hashtags array in the same order.');
  }
  if (tags.some((tag) => ['#fyp', '#viral', '#instagood', '#follow'].includes(tag.toLowerCase())) || new Set(tags.map((tag) => tag.toLowerCase())).size !== tags.length) {
    errors.push('Hashtags must be distinct and specific to the content.');
  }
  const captionBeforeTags = caption.split(/#[\p{L}\p{N}_]+/u)[0].trim();
  if (captionBeforeTags.split(/\s+/u).filter(Boolean).length > 80) errors.push('Instagram caption exceeds 80 words before hashtags.');
  if (!isText(content?.hook) || !captionBeforeTags.startsWith(content.hook)) errors.push('Caption must open with the exact hook.');
  if (!isText(content?.cta) || captionBeforeTags.split(content.cta).length !== 2) errors.push('The caption must include its stated CTA exactly once before the hashtags.');
  return { valid: errors.length === 0, errors };
}

export function assertValidContent(content) {
  const result = validateContent(content);
  if (!result.valid) {
    const error = new Error(`Content validation failed: ${result.errors.join(' ')}`);
    error.code = 'CONTENT_VALIDATION_FAILED';
    error.details = result.errors;
    throw error;
  }
  return content;
}
