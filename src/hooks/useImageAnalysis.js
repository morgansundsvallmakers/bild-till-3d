import { useCallback, useEffect, useMemo, useState } from 'react';
import { readRaster } from '../utils/imageProcessing.js';
import { importSVG } from '../utils/svgImport.js';
import { startAnalysis, findContoursAsync } from '../utils/workerAnalysis.js';

export function useImageAnalysis({low, high, minArea}) {
  const [fileName,setFileName]=useState('');
  const [raster,setRaster]=useState(null), [svgMode,setSvgMode]=useState(false);
  const [svgCandidates,setSvgCandidates]=useState([]), [candidates,setCandidates]=useState([]);
  // The UI still selects one contour; represent that selection as a list.
  const [selectedIndices,setSelectedIndices]=useState([0]);
  const choose=useCallback(index=>setSelectedIndices([index]),[]);
  const [analysisReady,setAnalysisReady]=useState(false);
  const [busy,setBusy]=useState(false), [error,setError]=useState('');

  useEffect(() => {
    if (svgMode || !raster || analysisReady) return;
    let live=true;
    startAnalysis()
      .then(() => { if (live) { setAnalysisReady(true); setError(''); } })
      .catch(err => { if (live) setError('Bildanalys: ' + (err.message || String(err))); });
    return () => { live=false; };
  },[raster,svgMode,analysisReady]);

  async function importFile(file,onImported) {
    setBusy(true);setError('');
    try {
      const isSvg=/\.svg$/i.test(file.name)||file.type==='image/svg+xml';
      const maxBytes=isSvg?5*1024*1024:25*1024*1024;
      if(file.size>maxBytes)throw new Error(isSvg?'SVG-filen är för stor. Max 5 MB.':'Bildfilen är för stor. Max 25 MB.');
      let suggestedScale=1;
      if(isSvg){
        const result=await importSVG(file);
        setSvgMode(true);setRaster(null);setSvgCandidates(result.candidates);setCandidates(result.candidates);
        suggestedScale=result.suggestedScale;
      }else{
        if(!['image/png','image/jpeg','image/webp'].includes(file.type))throw new Error('Filformatet stöds inte.');
        const img=await readRaster(file);
        setRaster(img);setSvgMode(false);setSvgCandidates([]);
      }
      choose(0);onImported(suggestedScale);
      setFileName(file.name);
    }catch(err){setError(err.message||String(err));}
    finally{setBusy(false);}
  }

  useEffect(() => {
    if(svgMode){setCandidates(svgCandidates);return;}
    if(!raster||!analysisReady)return;
    let active=true;
    const timer=setTimeout(()=>findContoursAsync(raster.canvas,low,minArea,high)
      .then(found=>{
        if(!active)return;
        setCandidates(found);choose(0);
        setError(found.length?'':high===null?'Inga konturer hittades. Prova ett annat tröskelvärde.':'Inga konturer hittades. Prova att ändra intensitetsfönstret.');
      })
      .catch(err=>{if(active)setError('Bildanalysen misslyckades: '+err.message);}),80);
    return ()=>{active=false;clearTimeout(timer);};
  },[raster,svgMode,svgCandidates,analysisReady,low,high,minArea,choose]);

  const selectedCandidates=useMemo(()=>selectedIndices.map(i=>candidates[i]).filter(Boolean),[selectedIndices,candidates]);
  return {fileName,raster,svgMode,candidates,chosen:selectedIndices[0]??0,choose,selectedCandidates,busy,error,importFile};
}
