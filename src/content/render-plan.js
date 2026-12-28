import { assertValidContent } from './validate.js';

export function createRenderPlan(content) {
  assertValidContent(content);
  if (content.format === 'carousel') {
    return {
      kind: 'carousel',
      dimensions: { width: 1080, height: 1350 },
      slides: content.slides.map((slide, index) => ({ index: index + 1, title: slide.title, body: slide.body })),
      brand: 'boomhybrid',
    };
  }
  if (content.format === 'reel_script') {
    return { kind: 'reel_script', hook: content.hook, scenes: content.slides ?? [], caption: content.caption };
  }
  return {
    kind: 'single_image',
    dimensions: { width: 1080, height: 1350 },
    title: content.workout ? content.topic : content.hook,
    lines: content.workout?.exercises?.map((exercise) => {
      const dose = exercise.reps ? `${exercise.sets ?? 1} x ${exercise.reps}` : `${exercise.duration_seconds}s`;
      const load = exercise.weight_kg ? ` @ ${exercise.weight_kg} kg` : '';
      return `${exercise.name}: ${dose}${load}`;
    }) ?? [content.caption],
    brand: 'boomhybrid',
  };
}
