import { grayAtOffset } from './grayscale.js';

// Round luminance into 256 bins.
export function grayscaleHistogram(data) {
  const bins = new Uint32Array(256);
  for(let i=0;i<data.length;i+=4){
    const gray=grayAtOffset(data,i);
    bins[Math.max(0,Math.min(255,Math.round(gray)))]++;
  }
  return bins;
}
