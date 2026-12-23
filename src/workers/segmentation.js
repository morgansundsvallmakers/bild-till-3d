// Intensity classification is independent from Marching Squares.
// The edge level keeps the original subpixel interpolation at the crossed limit.
export function createSegmentation(threshold, upper = null) {
  const windowMode = upper !== null;
  const inside = v => v >= threshold && (!windowMode || v <= upper);
  const edgeLevel = (a,b) => !windowMode ? threshold : (inside(a) ? b : a) < threshold ? threshold : upper;
  return { windowMode, inside, edgeLevel };
}
