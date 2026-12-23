import { useEffect, useMemo } from 'react';
import { createGeometry } from '../utils/geometry.js';
import { cleanCandidate } from '../utils/contourCleanup.js';
import { asCandidates } from '../utils/contourSelection.js';
import { simplifySelection } from '../utils/contourSimplification.js';

export function useModelGeometry(originalCandidate,scale,thickness,toleranceMM) {
  const cleaned=useMemo(()=>originalCandidate?asCandidates(originalCandidate).map(cleanCandidate):null,[originalCandidate]);
  const simplification=useMemo(()=>simplifySelection(cleaned,scale,toleranceMM),[cleaned,scale,toleranceMM]);
  const candidate=simplification.candidate;
  const geometry=useMemo(()=>{
    if(!candidate)return null;
    try{return createGeometry(candidate,scale,thickness);}catch{return null;}
  },[candidate,scale,thickness]);
  useEffect(()=>()=>{geometry?.dispose();},[geometry]);
  return {candidate,simplification,geometry};
}
