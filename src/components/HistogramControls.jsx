import { useMemo, useRef } from 'react';
import { grayscaleHistogram } from '../utils/histogram.js';

export default function HistogramControls({ raster, threshold, setThreshold, mode, setMode, low, setLow, high, setHigh }) {
  const bins=useMemo(()=>{
    const ctx=raster.canvas.getContext('2d',{willReadFrequently:true});
    return grayscaleHistogram(ctx.getImageData(0,0,raster.width,raster.height).data);
  },[raster]);
  const max=Math.log1p(Math.max(...bins));
  const windowMode=mode==='window', left=windowMode?low:threshold, right=windowMode?high:255;
  const drag=useRef(null);
  const xValue=e=>{
    const rect=e.currentTarget.getBoundingClientRect();
    return Math.max(0,Math.min(255,Math.round((e.clientX-rect.left)/rect.width*255)));
  };
  const change=(value,handle)=>{
    if(!windowMode)setThreshold(value);
    else if(handle==='low')setLow(Math.min(value,high-1));
    else setHigh(Math.max(value,low+1));
  };
  const start=e=>{
    if(e.button!==0)return;
    const value=xValue(e);
    drag.current=!windowMode||Math.abs(value-low)<=Math.abs(value-high)?'low':'high';
    e.currentTarget.setPointerCapture(e.pointerId);
    change(value,drag.current);
  };
  const move=e=>{if(drag.current!==null)change(xValue(e),drag.current);};
  return <div className="histogram-controls">
    <div className="row wrap">
      <strong>Histogram</strong>
      <div className="histogram-mode" role="group" aria-label="Segmentering">
        <button type="button" aria-pressed={!windowMode} className={!windowMode?'selected':''} onClick={()=>setMode('threshold')}>Tröskelvärde</button>
        <button type="button" aria-pressed={windowMode} className={windowMode?'selected':''} onClick={()=>setMode('window')}>Intensitetsfönster</button>
      </div>
    </div>
    <svg className="histogram-plot" viewBox="0 0 256 84" preserveAspectRatio="none" role="img" aria-label="Histogram över bildens gråskala. Reglagen nedanför kan också användas."
      onPointerDown={start} onPointerMove={move} onPointerUp={()=>drag.current=null} onPointerCancel={()=>drag.current=null} onLostPointerCapture={()=>drag.current=null}>
      <rect x={left} y="0" width={right-left+1} height="84" fill="#087f86" opacity=".16"/>
      {Array.from(bins,(n,i)=>{const h=max?Math.log1p(n)/max*80:0;return <rect key={i} x={i} y={84-h} width="1" height={h} fill={i>=left&&i<=right?'#087f86':'#849ba7'}/>;})}
      <line x1={left+.5} x2={left+.5} y1="0" y2="84" stroke="#174b5e" strokeWidth="1.25" vectorEffect="non-scaling-stroke"/>
      {windowMode&&<line x1={right+.5} x2={right+.5} y1="0" y2="84" stroke="#174b5e" strokeWidth="1.25" vectorEffect="non-scaling-stroke"/>}
    </svg>
    <div className="histogram-gray" aria-hidden="true"/>
    <div className="histogram-ticks" aria-hidden="true"><span>0</span><span>64</span><span>128</span><span>192</span><span>255</span></div>
    <div className="histogram-ranges">
      {windowMode ? <>
        <label><span>Nedre gräns <output>{low}</output></span><input type="range" min="0" max={high-1} value={low} onChange={e=>setLow(Number(e.target.value))}/></label>
        <label><span>Övre gräns <output>{high}</output></span><input type="range" min={low+1} max="255" value={high} onChange={e=>setHigh(Number(e.target.value))}/></label>
      </> : <label><span>Tröskelvärde <output>{threshold}</output></span><input type="range" min="0" max="255" value={threshold} onChange={e=>setThreshold(Number(e.target.value))}/></label>}
    </div>
    <p className="hint histogram-hint">{windowMode?'Konturer söks inom markerat intensitetsintervall.':'Klicka eller dra i histogrammet för att ändra tröskelvärdet.'} Histogrammets höjd visas logaritmiskt.</p>
  </div>;
}
