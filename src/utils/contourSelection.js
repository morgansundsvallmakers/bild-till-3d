// A selection contains independent filled regions, each with its own holes.
// All regions retain their original image coordinates.
export function asCandidates(selection) {
  return Array.isArray(selection) ? selection : selection ? [selection] : [];
}

export function selectionBounds(selection) {
  let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;
  for(const candidate of asCandidates(selection)){
    for(const {x,y} of candidate.points){
      minX=Math.min(minX,x);maxX=Math.max(maxX,x);
      minY=Math.min(minY,y);maxY=Math.max(maxY,y);
    }
  }
  return {minX,minY,maxX,maxY};
}
