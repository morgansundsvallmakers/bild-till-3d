import { useCallback, useEffect, useMemo, useState } from 'react';
import { readRaster } from '../utils/imageProcessing.js';
import { importSVG } from '../utils/svgImport.js';
import { startAnalysis, findContoursAsync } from '../utils/workerAnalysis.js';

export function useImageAnalysis({threshold, activeWindows, minArea}) {
  const [fileName,setFileName]=useState('');
  const [raster,setRaster]=useState(null), [svgMode,setSvgMode]=useState(false);
  const [svgCandidates,setSvgCandidates]=useState([]), [candidates,setCandidates]=useState([]);
  // Indices are local to the current analysis; reset them when it changes.
  const [selectedIndices,setSelectedIndices]=useState([0]);
  const [multiSelect,setMultiSelect]=useState(false);
  const resetSelection=useCallback(()=>setSelectedIndices([0]),[]);
  const choose=index=>setSelectedIndices(current=>multiSelect
    ? current.includes(index)?current.filter(i=>i!==index):[...current,index].sort((a,b)=>a-b)
    : [index]);
  const changeMultiSelect=enabled=>{
    setMultiSelect(enabled);
    if(!enabled)setSelectedIndices(current=>[current[0]??0]);
  };
  const selectAll=()=>setSelectedIndices(candidates.map((_,i)=>i));
  const clearSelection=()=>setSelectedIndices([]);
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
        setRaster(img);setSvgMode(false);setSvgCandidates([]);setCandidates([]);
      }
      resetSelection();onImported(suggestedScale);
      setFileName(file.name);
    }catch(err){setError(err.message||String(err));}
    finally{setBusy(false);}
  }

  useEffect(() => {
    if(svgMode){setCandidates(svgCandidates);return;}
    if(!raster||!analysisReady)return;
    let active=true;
    const timer=setTimeout(()=>findContoursAsync(raster.canvas,threshold,minArea,null,activeWindows)
      .then(found=>{
        if(!active)return;
        setCandidates(found);resetSelection();
        setError(found.length?'':activeWindows===null?'Inga konturer hittades. Prova ett annat tröskelvärde.':'Inga konturer hittades. Prova att ändra intensitetsfönstren.');
      })
      .catch(err=>{if(active)setError('Bildanalysen misslyckades: '+err.message);}),80);
    return ()=>{active=false;clearTimeout(timer);};
  },[raster,svgMode,svgCandidates,analysisReady,threshold,activeWindows,minArea,resetSelection]);

  const selectedCandidates=useMemo(()=>selectedIndices.map(i=>candidates[i]).filter(Boolean),[selectedIndices,candidates]);
  return {fileName,raster,svgMode,candidates,selectedIndices,multiSelect,changeMultiSelect,selectAll,clearSelection,choose,selectedCandidates,busy,error,importFile};
}
