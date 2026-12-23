// Same luminance weights as the Marching Squares worker. Round into 256 bins.
export function grayscaleHistogram(data) {
  const bins = new Uint32Array(256);
  for(let i=0;i<data.length;i+=4){
    const gray=0.2126*data[i]+0.7152*data[i+1]+0.0722*data[i+2];
    bins[Math.max(0,Math.min(255,Math.round(gray)))]++;
  }
  return bins;
}
