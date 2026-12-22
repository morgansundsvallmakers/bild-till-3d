// Form-preserving cleanup only: no distance tolerance and no smoothing.
const same = (a, b) => a.x === b.x && a.y === b.y;

function redundant(a, b, c) {
  const abx = b.x - a.x, aby = b.y - a.y;
  const bcx = c.x - b.x, bcy = c.y - b.y;
  // B must be on the straight segment A-C, not a local reversal or corner.
  return abx * bcy === aby * bcx && abx * bcx + aby * bcy > 0;
}

export function cleanRing(points) {
  const stack = [];
  for (const point of points) {
    if (stack.length && same(stack[stack.length - 1], point)) continue;
    while (stack.length >= 2 && redundant(stack[stack.length - 2], stack[stack.length - 1], point)) {
      stack.pop();
    }
    stack.push(point);
  }
  if (stack.length > 1 && same(stack[0], stack[stack.length - 1])) stack.pop();
  // The starting point of a closed ring can also lie in the middle of a line.
  let start = 0, end = stack.length - 1;
  while (end - start + 1 > 3) {
    if (redundant(stack[end], stack[start], stack[start + 1])) start++;
    else if (redundant(stack[end - 1], stack[end], stack[start])) end--;
    else break;
  }
  // Never drop a ring or hole, even for malformed or degenerate input.
  if (end - start + 1 < 3) return points;
  if (end - start + 1 === points.length) return points;
  return stack.slice(start, end + 1);
}

export function cleanCandidate(candidate) {
  if (!candidate) return null;
  return { ...candidate, points: cleanRing(candidate.points),
    holes: (candidate.holes || []).map(cleanRing) };
}
