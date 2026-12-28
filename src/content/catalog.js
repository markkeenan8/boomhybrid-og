export const CONTENT_TYPES = Object.freeze([
  'strength', 'hybrid', 'hyrox', 'conditioning', 'endurance', 'education', 'challenge',
]);

export const FORMATS = Object.freeze(['single_image', 'carousel', 'reel_script']);
export const DIFFICULTIES = Object.freeze(['beginner', 'intermediate', 'advanced']);

export const WORKOUT_TEMPLATES = Object.freeze({
  strength: { minMinutes: 20, maxMinutes: 50, minExercises: 2, maxExercises: 5, minPatterns: 2, maxHinges: 1, maxHighFatigue: 2, guidance: 'One main lift plus up to three accessories. Use at most one hinge/deadlift movement; rest 2–3 minutes on challenging compound lifts and 60–120 seconds on accessories.' },
  hybrid: { minMinutes: 20, maxMinutes: 45, minExercises: 3, maxExercises: 5, minPatterns: 2, maxHinges: 1, maxHighFatigue: 3, guidance: 'Pair one strength pattern with one engine or conditioning element. Keep transitions simple and use a repeatable pace.' },
  hyrox: { minMinutes: 20, maxMinutes: 50, minExercises: 3, maxExercises: 6, minPatterns: 2, maxHinges: 1, maxHighFatigue: 3, guidance: 'Use a small number of stations, include an engine element and a functional station, and keep the effort below race-day maximal.' },
  conditioning: { minMinutes: 10, maxMinutes: 35, minExercises: 2, maxExercises: 4, minPatterns: 2, maxHinges: 1, maxHighFatigue: 3, guidance: 'Use clear work and recovery intervals, a manageable number of movements, and a pace that can be repeated.' },
  endurance: { minMinutes: 20, maxMinutes: 120, minExercises: 1, maxExercises: 2, minPatterns: 1, maxHinges: 0, maxHighFatigue: 1, guidance: 'Use an easy, conversational effort cue rather than a generic heart-rate target.' },
});

// Deliberately conservative allow-list: add aliases and equipment only after review.
export const EXERCISE_CATALOG = Object.freeze({
  'barbell back squat': ['barbell', 'rack'],
  'barbell deadlift': ['barbell'],
  'barbell romanian deadlift': ['barbell'],
  'dumbbell romanian deadlift': ['dumbbells'],
  'barbell bench press': ['barbell', 'bench'],
  'dumbbell bench press': ['dumbbells', 'bench'],
  'dumbbell row': ['dumbbells', 'bench'],
  'goblet squat': ['dumbbell'],
  'kettlebell swing': ['kettlebell'],
  'kettlebell deadlift': ['kettlebell'],
  'barbell hip thrust': ['barbell', 'bench'],
  'bodyweight hip thrust': ['bench', 'clear floor space'],
  'hamstring walkout': ['clear floor space'],
  'running': ['running space'],
  'rowing': ['rower'],
  'ski erg': ['ski erg'],
  'assault bike': ['air bike'],
  'sled push': ['sled', 'track'],
  'sled pull': ['sled', 'rope', 'track'],
  'wall ball': ['wall ball', 'target'],
  'burpee broad jump': ['clear floor space'],
  'walking lunge': ['clear floor space'],
  'push-up': ['clear floor space'],
  'plank': ['clear floor space'],
  'box step-up': ['box'],
  'farmer carry': ['dumbbells or kettlebells', 'clear floor space'],
  'sit-up': ['exercise mat'],
  'assault bike intervals': ['air bike'],
});

export const EXERCISE_PATTERNS = Object.freeze({
  'barbell back squat': 'squat',
  'barbell deadlift': 'hinge',
  'barbell romanian deadlift': 'hinge',
  'dumbbell romanian deadlift': 'hinge',
  'barbell bench press': 'push',
  'dumbbell bench press': 'push',
  'dumbbell row': 'pull',
  'goblet squat': 'squat',
  'kettlebell swing': 'hinge',
  'kettlebell deadlift': 'hinge',
  'barbell hip thrust': 'hip_extension',
  'bodyweight hip thrust': 'hip_extension',
  'hamstring walkout': 'core',
  'running': 'engine',
  'rowing': 'engine',
  'ski erg': 'engine',
  'assault bike': 'engine',
  'assault bike intervals': 'engine',
  'sled push': 'station',
  'sled pull': 'station',
  'wall ball': 'station',
  'burpee broad jump': 'station',
  'walking lunge': 'single_leg',
  'box step-up': 'single_leg',
  'push-up': 'push',
  'plank': 'core',
  'farmer carry': 'carry',
  'sit-up': 'core',
});

export const HIGH_FATIGUE_EXERCISES = Object.freeze([
  'barbell back squat', 'barbell deadlift', 'barbell romanian deadlift',
  'dumbbell romanian deadlift', 'kettlebell swing', 'kettlebell deadlift',
  'sled push', 'sled pull', 'wall ball', 'burpee broad jump', 'assault bike intervals',
]);

export const TIME_BASED_EXERCISES = Object.freeze([
  'running', 'rowing', 'ski erg', 'assault bike', 'assault bike intervals', 'plank', 'farmer carry',
]);

export const UNILATERAL_EXERCISES = Object.freeze([
  'dumbbell row', 'walking lunge', 'box step-up',
]);

export const WORKOUT_TYPES = Object.freeze([
  'strength', 'hybrid', 'hyrox', 'conditioning', 'endurance',
]);
