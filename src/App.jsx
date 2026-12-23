import { useState } from 'react';
import ImageUpload from './components/ImageUpload.jsx';
import ContourEditor from './components/ContourEditor.jsx';
import Calibration from './components/Calibration.jsx';
import ModelViewer from './components/ModelViewer.jsx';
import ExportPanel from './components/ExportPanel.jsx';
import { useSegmentationSettings } from './hooks/useSegmentationSettings.js';
import { useImageAnalysis } from './hooks/useImageAnalysis.js';
import { useModelGeometry } from './hooks/useModelGeometry.js';
import { DEFAULT_UP } from './utils/orientation.js';

const STEPS = ['Bild','Kontur','Mått','3D'];
export default function App() {
  const [step,setStep] = useState(0);
  const segmentation=useSegmentationSettings();
  const {fileName,raster,svgMode,candidates,selectedIndices,multiSelect,changeMultiSelect,selectAll,clearSelection,choose,selectedCandidates,busy,error,importFile}=useImageAnalysis(segmentation);
  const [showImage,setShowImage]=useState(true), [scale,setScale]=useState(1), [thickness,setThickness]=useState(5);
  const [up,setUp]=useState(DEFAULT_UP);
  const [toleranceMM,setToleranceMM]=useState(0);
  const [maxTextureSize,setMaxTextureSize]=useState(0);
  const [textureBack,setTextureBack]=useState(false);
  const [useTexture,setUseTexture]=useState(true), [sideColor,setSideColor]=useState('#808080');
  const originalCandidate=selectedCandidates.length?selectedCandidates:null;
  const {candidate,simplification,geometry}=useModelGeometry(originalCandidate,scale,thickness,toleranceMM);
  const handleImport=file=>importFile(file,suggestedScale=>{
    setScale(suggestedScale);setUp(DEFAULT_UP);setToleranceMM(0);setStep(1);
  });
  return <div className="app">
    <header><div><p className="eyebrow">MAKERSPACE · 2,5D</p><h1>Bild till 3D</h1><p>Från bild till utskrivbar modell – direkt i webbläsaren.</p></div></header>
    <nav className="steps" aria-label="Arbetssteg">{STEPS.map((name,i)=><button key={name} className={step===i?'active':''} onClick={()=>setStep(i)} disabled={i>0&&!fileName || i>1&&!originalCandidate}>{i+1}. {name}</button>)}</nav>
    {fileName&&<div className="filebar">Fil: <strong>{fileName}</strong> <button onClick={()=>setStep(0)}>Byt bild</button></div>}
    {error&&<div className="notice" role="status">{error}</div>}
    {step===0&&<ImageUpload onFile={handleImport} busy={busy}/>}
    {step===1&&<ContourEditor raster={raster} candidates={candidates} selectedIndices={selectedIndices} onChoose={choose}
      multiSelect={multiSelect} setMultiSelect={changeMultiSelect} onSelectAll={selectAll} onClearSelection={clearSelection}
      segmentation={segmentation} showImage={showImage} setShowImage={setShowImage} svgMode={svgMode}/>}
    {step===2&&<Calibration candidate={originalCandidate} scale={scale} setScale={setScale}/>}
    {step===3&&<><section className="panel"><h2>Modellens tjocklek</h2>
      <label className="inline-label">Tjocklek i mm <input type="number" min="0.01" step="0.5" value={thickness} onChange={e=>setThickness(Number(e.target.value))}/></label></section>
      <section className="panel"><label className="inline-label"><input type="checkbox" checked={useTexture && !!raster} disabled={!raster} onChange={e=>setUseTexture(e.target.checked)}/> Använd originalbild som textur</label>{useTexture && raster && <><label className="inline-label"><input type="checkbox" checked={textureBack} onChange={e=>setTextureBack(e.target.checked)}/> Textur även på baksidan</label><label className="inline-label">{textureBack?'Kantfärg':'Kant- och undersidesfärg'} <input type="color" value={sideColor} onChange={e=>setSideColor(e.target.value)}/></label></>}</section>
      <ModelViewer textureBack={textureBack} toleranceMM={toleranceMM} setToleranceMM={setToleranceMM} simplification={simplification} up={up} setUp={setUp} geometry={geometry} raster={useTexture?raster:null} candidate={candidate} scale={scale} sideColor={sideColor}/><ExportPanel textureBack={textureBack} maxTextureSize={maxTextureSize} setMaxTextureSize={setMaxTextureSize} up={up} candidate={candidate} geometry={geometry} scale={scale} raster={useTexture?raster:null} sideColor={sideColor}/></>}
    {fileName&&<footer className="row navfoot"><button disabled={step===0} onClick={()=>setStep(s=>Math.max(0,s-1))}>Föregående</button>
      {step<3?<button className="primary" disabled={step===1&&!originalCandidate} onClick={()=>setStep(s=>Math.min(3,s+1))}>Nästa: {STEPS[step+1]}</button>:
      <span className="hint">Kontrollera alltid storleken i din slicer.</span>}</footer>}
    <p className="footer-note">Prototyp: enkla plana föremål och slutna konturer. Filerna bearbetas lokalt i webbläsaren.</p>
  </div>;
}
