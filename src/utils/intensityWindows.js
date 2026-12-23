// Treat overlapping intervals as one selected band. Adjacent integer limits
// remain separate: luminance is interpolated as a floating-point value.
export const MAX_WINDOWS=16;
export function normalizeWindows(windows) {
  if(!Array.isArray(windows)||!windows.length||windows.length>MAX_WINDOWS)
    throw new Error('Välj mellan 1 och '+MAX_WINDOWS+' intensitetsfönster.');
  const sorted=windows.map(({low,high})=>{
    if(!Number.isFinite(low)||!Number.isFinite(high)||low<0||high>255||low>=high)
      throw new Error('Ogiltigt intensitetsfönster.');
    return {low,high};
  }).sort((a,b)=>a.low-b.low||a.high-b.high);
  const merged=[];
  for(const band of sorted){
    const last=merged.at(-1);
    if(last&&band.low<=last.high)last.high=Math.max(last.high,band.high);
    else merged.push(band);
  }
  return merged;
}

// Place a new window in a currently unselected range rather than duplicating
// the existing one. The user can freely move or overlap it afterwards.
export function nextWindow(windows) {
  if(windows.length>=MAX_WINDOWS)return null;
  const merged=normalizeWindows(windows);
  let start=0,best=null;
  for(const band of [...merged,{low:256,high:256}]){
    const end=Math.ceil(band.low)-1;
    if(end-start>=1&&(!best||end-start>best.high-best.low))best={low:start,high:end};
    start=Math.floor(band.high)+1;
  }
  if(!best)return null;
  const inset=Math.floor((best.high-best.low)/4);
  return {low:best.low+inset,high:best.high-inset};
}
