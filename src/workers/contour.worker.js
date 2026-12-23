import { marchingSquares, marchingWindowRegions } from './marchingSquares.js';
import { buildCandidates } from './contourTopology.js';

// Worker entry point: only the message protocol lives here.
function analyse({ id, pixels, width, height, threshold, minArea, upper = null, windows = null }) {
  const data = new Uint8ClampedArray(pixels);
  const candidates = windows===null
    ? buildCandidates(marchingSquares(data,width,height,threshold,upper),minArea,upper!==null)
    : marchingWindowRegions(data,width,height,windows)
        .flatMap(loops=>buildCandidates(loops,minArea,true))
        .sort((a,b)=>b.area-a.area).slice(0,30)
        .map((candidate,id)=>({...candidate,id}));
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
