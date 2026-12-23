import { useEffect, useMemo, useState } from 'react';
import ImageUpload from './components/ImageUpload.jsx';
import ContourEditor from './components/ContourEditor.jsx';
import Calibration from './components/Calibration.jsx';
import ModelViewer from './components/ModelViewer.jsx';
import ExportPanel from './components/ExportPanel.jsx';
import { readRaster } from './utils/imageProcessing.js';
import { startAnalysis, findContoursAsync } from './utils/workerAnalysis.js';
import { importSVG } from './utils/svgImport.js';
import { createGeometry } from './utils/geometry.js';
import { cleanCandidate } from './utils/contourCleanup.js';
import { simplifyCandidate } from './utils/contourSimplification.js';
import { DEFAULT_UP } from './utils/orientation.js';

const STEPS = ['Bild','Kontur','Mått','3D'];
export default function App() {
  const [step,setStep] = useState(0), [fileName,setFileName]=useState('');
  const [raster,setRaster]=useState(null), [svgMode,setSvgMode]=useState(false), [svgCandidates,setSvgCandidates]=useState([]);
  const [candidates,setCandidates]=useState([]), [chosen,setChosen]=useState(0);
  const [threshold,setThreshold]=useState(130),[minArea,setMinArea]=useState(80);
  const [intensityMode,setIntensityMode]=useState('threshold');
  const [windowLow,setWindowLow]=useState(80), [windowHigh,setWindowHigh]=useState(180);
  const [showImage,setShowImage]=useState(true), [scale,setScale]=useState(1), [thickness,setThickness]=useState(5);
  const [up,setUp]=useState(DEFAULT_UP);
  const [toleranceMM,setToleranceMM]=useState(0);
  const [maxTextureSize,setMaxTextureSize]=useState(0);
  const [textureBack,setTextureBack]=useState(false);
  const [useTexture,setUseTexture]=useState(true), [sideColor,setSideColor]=useState('#808080');
  const [analysisReady,setAnalysisReady]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
  useEffect(() => {
    if (svgMode || !raster || analysisReady) return;
    let live = true;
    startAnalysis()
      .then(() => { if (live) { setAnalysisReady(true); setError(''); } })
      .catch(err => { if (live) setError('Bildanalys: ' + (err.message || String(err))); });
    return () => { live = false; };
  }, [raster, svgMode, analysisReady]);
  async function importFile(file) {
    setBusy(true);setError('');
    try {
      const isSvg = /\.svg$/i.test(file.name) || file.type==='image/svg+xml';
      const maxBytes = isSvg ? 5 * 1024 * 1024 : 25 * 1024 * 1024;
      if (file.size > maxBytes) {
        throw new Error(isSvg ? 'SVG-filen är för stor. Max 5 MB.' : 'Bildfilen är för stor. Max 25 MB.');
      }
      if (isSvg) {
        const result=await importSVG(file);
        setSvgMode(true);setRaster(null);setSvgCandidates(result.candidates);setCandidates(result.candidates);
        setScale(result.suggestedScale);setChosen(0);
      } else {
        if (!['image/png','image/jpeg','image/webp'].includes(file.type)) throw new Error('Filformatet stöds inte.');
        const img=await readRaster(file);
        setRaster(img);setSvgMode(false);setSvgCandidates([]);setScale(1);setChosen(0);
      }
      setUp(DEFAULT_UP);setToleranceMM(0);setFileName(file.name);setStep(1);
    } catch(err){setError(err.message||String(err));}
    finally{setBusy(false);}
  }
  const low=intensityMode==='window'?windowLow:threshold;
  const high=intensityMode==='window'?windowHigh:null;
  useEffect(() => {
    if (svgMode) { setCandidates(svgCandidates); return; }
    if (!raster || !analysisReady) return;
    let active=true;
    const timer=setTimeout(()=>findContoursAsync(raster.canvas,low,minArea,high)
      .then(found => {
        if (!active) return;
        setCandidates(found);
        setChosen(0);
        setError(found.length ? '' : high===null?'Inga konturer hittades. Prova ett annat tröskelvärde.':'Inga konturer hittades. Prova att ändra intensitetsfönstret.');
      })
      .catch(err => { if(active)setError('Bildanalysen misslyckades: '+err.message); }),80);
    return ()=>{active=false;clearTimeout(timer);};
  },[raster,svgMode,svgCandidates,analysisReady,low,high,minArea]);
  const originalCandidate=candidates[chosen]||null;
  const cleaned=useMemo(()=>cleanCandidate(originalCandidate),[originalCandidate]);
  const simplification=useMemo(()=>simplifyCandidate(cleaned,scale,toleranceMM),[cleaned,scale,toleranceMM]);
  const candidate=simplification.candidate;
  const geometry=useMemo(()=>{if(!candidate)return null;try{return createGeometry(candidate,scale,thickness);}catch{return null;}},[candidate,scale,thickness]);
  useEffect(()=>()=>{geometry?.dispose();},[geometry]);
  return <div className="app">
    <header><div><p className="eyebrow">MAKERSPACE · 2,5D</p><h1>Bild till 3D</h1><p>Från bild till utskrivbar modell – direkt i webbläsaren.</p></div></header>
    <nav className="steps" aria-label="Arbetssteg">{STEPS.map((name,i)=><button key={name} className={step===i?'active':''} onClick={()=>setStep(i)} disabled={i>0&&!fileName}>{i+1}. {name}</button>)}</nav>
    {fileName&&<div className="filebar">Fil: <strong>{fileName}</strong> <button onClick={()=>setStep(0)}>Byt bild</button></div>}
    {error&&<div className="notice" role="status">{error}</div>}
    {step===0&&<ImageUpload onFile={importFile} busy={busy}/>}
    {step===1&&<ContourEditor raster={raster} candidates={candidates} chosen={chosen} onChoose={setChosen}
      threshold={threshold} setThreshold={setThreshold} intensityMode={intensityMode} setIntensityMode={setIntensityMode} windowLow={windowLow} setWindowLow={setWindowLow} windowHigh={windowHigh} setWindowHigh={setWindowHigh}
      minArea={minArea} setMinArea={setMinArea} showImage={showImage} setShowImage={setShowImage} svgMode={svgMode}/>}
    {step===2&&<Calibration candidate={originalCandidate} scale={scale} setScale={setScale}/>}
    {step===3&&<><section className="panel"><h2>Modellens tjocklek</h2>
      <label className="inline-label">Tjocklek i mm <input type="number" min="0.01" step="0.5" value={thickness} onChange={e=>setThickness(Number(e.target.value))}/></label></section>
      <section className="panel"><label className="inline-label"><input type="checkbox" checked={useTexture && !!raster} disabled={!raster} onChange={e=>setUseTexture(e.target.checked)}/> Använd originalbild som textur</label>{useTexture && raster && <><label className="inline-label"><input type="checkbox" checked={textureBack} onChange={e=>setTextureBack(e.target.checked)}/> Textur även på baksidan</label><label className="inline-label">{textureBack?'Kantfärg':'Kant- och undersidesfärg'} <input type="color" value={sideColor} onChange={e=>setSideColor(e.target.value)}/></label></>}</section>
      <ModelViewer textureBack={textureBack} toleranceMM={toleranceMM} setToleranceMM={setToleranceMM} simplification={simplification} up={up} setUp={setUp} geometry={geometry} raster={useTexture?raster:null} candidate={candidate} scale={scale} sideColor={sideColor}/><ExportPanel textureBack={textureBack} maxTextureSize={maxTextureSize} setMaxTextureSize={setMaxTextureSize} up={up} candidate={candidate} geometry={geometry} scale={scale} raster={useTexture?raster:null} sideColor={sideColor}/></>}
    {fileName&&<footer className="row navfoot"><button disabled={step===0} onClick={()=>setStep(s=>Math.max(0,s-1))}>Föregående</button>
      {step<3?<button className="primary" onClick={()=>setStep(s=>Math.min(3,s+1))}>Nästa: {STEPS[step+1]}</button>:
      <span className="hint">Kontrollera alltid storleken i din slicer.</span>}</footer>}
    <p className="footer-note">Prototyp: enkla plana föremål och slutna konturer. Filerna bearbetas lokalt i webbläsaren.</p>
  </div>;
}
