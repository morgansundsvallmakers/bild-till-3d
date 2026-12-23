import { marchingSquares } from './marchingSquares.js';
import { buildCandidates } from './contourTopology.js';

// Worker entry point: only the message protocol lives here.
function analyse({ id, pixels, width, height, threshold, minArea, upper = null }) {
  const data = new Uint8ClampedArray(pixels);
  const loops = marchingSquares(data,width,height,threshold,upper);
  const candidates = buildCandidates(loops,minArea,upper !== null);
  self.postMessage({ type:'result', id, candidates });
}
self.onmessage = event => {
  const data = event.data;
  if (data.type === 'analyze') {
    try { analyse(data); }
    catch (error) { self.postMessage({ type:'failure', id:data.id, message:String(error?.message||error) }); }
  }
};
self.postMessage({ type:'status', message:'Worker startad – Marching Squares redo' });
self.postMessage({ type:'ready' });
