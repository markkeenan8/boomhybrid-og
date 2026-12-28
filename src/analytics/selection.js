export function adjustSelectionWeights({ weights, recommendation, allowedTypes, maxShift = 0.1 }) {
  const next = { ...weights };
  if (recommendation?.kind !== 'bounded_selection' || !allowedTypes.includes(recommendation.candidate)) return next;
  const target = recommendation.candidate;
  const current = Number.isFinite(next[target]) ? next[target] : 0;
  const shift = Math.min(Math.max(maxShift, 0), 0.1);
  next[target] = Math.min(1, current + shift);
  const others = allowedTypes.filter((type) => type !== target && Number.isFinite(next[type]));
  const reduction = others.length ? shift / others.length : 0;
  for (const type of others) next[type] = Math.max(0, next[type] - reduction);
  const total = allowedTypes.reduce((sum, type) => sum + (next[type] ?? 0), 0);
  return total > 0 ? Object.fromEntries(allowedTypes.map((type) => [type, (next[type] ?? 0) / total])) : next;
}

export function chooseContentType(weights, random = Math.random) {
  const entries = Object.entries(weights).filter(([, weight]) => Number.isFinite(weight) && weight > 0);
  const total = entries.reduce((sum, [, weight]) => sum + weight, 0);
  if (!total) throw new TypeError('At least one positive content type weight is required.');
  let cursor = random() * total;
  for (const [type, weight] of entries) {
    cursor -= weight;
    if (cursor <= 0) return type;
  }
  return entries.at(-1)[0];
}
