function words(value) {
  return new Set(String(value ?? '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((word) => word.length > 2));
}

function jaccard(a, b) {
  const left = words(a);
  const right = words(b);
  if (!left.size || !right.size) return 0;
  let overlap = 0;
  for (const word of left) if (right.has(word)) overlap++;
  return overlap / (left.size + right.size - overlap);
}

export function similarityScore(candidate, previous) {
  const topicHook = jaccard(`${candidate.topic} ${candidate.hook}`, `${previous.topic} ${previous.hook}`);
  const caption = jaccard(candidate.caption, previous.caption);
  const movementsA = new Set((candidate.workout?.exercises ?? []).map((x) => x.name.toLowerCase()));
  const movementsB = new Set((previous.workout?.exercises ?? []).map((x) => x.name.toLowerCase()));
  let movementOverlap = 0;
  for (const name of movementsA) if (movementsB.has(name)) movementOverlap++;
  const movementScore = movementsA.size && movementsB.size ? movementOverlap / (movementsA.size + movementsB.size - movementOverlap) : 0;
  return Math.max(topicHook, caption, movementScore * 0.8);
}

export function findDuplicate(candidate, history, threshold = 0.72) {
  return history.find((previous) => similarityScore(candidate, previous) >= threshold) ?? null;
}
