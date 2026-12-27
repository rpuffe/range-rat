// Send only the first `n` entries of an instanced attribute to the graphics card. The balls, the ground shadows and the
// distant golfers reserve room for a full field, and most of it is empty most of the time.
export function uploadFirst(attr, n) {
  if (!attr || n <= 0) return;
  attr.clearUpdateRanges();
  attr.addUpdateRange(0, Math.min(n, attr.count) * attr.itemSize);
  attr.needsUpdate = true;
}
