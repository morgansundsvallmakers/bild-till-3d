// Resize only the export texture, not the raster used for contour analysis or UVs.
export function textureDimensions(width, height, maxSize = 0) {
  const ratio = maxSize > 0 ? Math.min(1, maxSize / Math.max(width, height)) : 1;
  return { width: Math.max(1, Math.round(width * ratio)), height: Math.max(1, Math.round(height * ratio)) };
}

export function resizeTextureCanvas(source, maxSize = 0) {
  const { width, height } = textureDimensions(source.width, source.height, maxSize);
  if (width === source.width && height === source.height) return source;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Texturen kunde inte förminskas.');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  return canvas;
}
