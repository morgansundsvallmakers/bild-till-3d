// Shared luminance calculation for histogram and contour segmentation.
export function grayAtOffset(data, i) {
  return 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
}
export function grayAt(data, width, x, y) {
  return grayAtOffset(data, (y * width + x) * 4);
}
