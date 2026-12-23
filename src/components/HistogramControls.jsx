import { useMemo, useRef, useState } from 'react';
import { grayscaleHistogram } from '../utils/histogram.js';
import { MAX_WINDOWS } from '../utils/intensityWindows.js';

const colorFor=id=>id===0?'#087f86':`hsl(${(184+id*137.508)%360} 65% 38%)`;

export default function HistogramControls({ raster, segmentation }) {
  const {threshold,setThreshold,mode,setMode,windows,setBoundary,addWindow,removeWindow,canAddWindow}=segmentation;
  const bins=useMemo(()=>{
    const ctx=raster.canvas.getContext('2d',{willReadFrequently:true});
    return grayscaleHistogram(ctx.getImageData(0,0,raster.width,raster.height).data);
  },[raster]);
  const max=Math.log1p(Math.max(...bins));
  const windowMode=mode==='window';
  const [activeId,setActiveId]=useState(0);
  const active=windows.find(w=>w.id===activeId)||windows[0];
  const ranges=windowMode?windows:[{id:0,low:threshold,high:255}];
  const drag=useRef(null);
  const xValue=e=>{
    const rect=e.currentTarget.getBoundingClientRect();
    return Math.max(0,Math.min(255,Math.round((e.clientX-rect.left)/rect.width*256-.5)));
  };
  const change=(value,handle)=>{
    if(!windowMode)setThreshold(value);
    else setBoundary(handle.id,handle.boundary,value);
  };
  const start=e=>{
    if(e.button!==0)return;
    const value=xValue(e);
    if(!windowMode)drag.current={id:0,boundary:'low'};
    else{
      // The active band wins ties when boundaries overlap. Every interval
      // can also be chosen explicitly from the controls below the plot.
      const options=[active,...windows.filter(w=>w.id!==active.id)]
        .flatMap(w=>['low','high'].map(boundary=>({id:w.id,boundary,distance:Math.abs(value-w[boundary])})));
      drag.current=options.reduce((best,h)=>h.distance<best.distance?h:best);
      setActiveId(drag.current.id);
    }
    e.currentTarget.setPointerCapture(e.pointerId);
    change(value,drag.current);
  };
  const move=e=>{if(drag.current!==null)change(xValue(e),drag.current);};
  const ordered=windowMode?[...ranges.filter(w=>w.id!==active.id),active]:ranges;
  const topFirst=[...ordered].reverse();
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
      {ordered.map(w=><rect key={w.id} x={w.low} y="0" width={w.high-w.low+1} height="84" fill={colorFor(w.id)} opacity=".15"/>)}
      {Array.from(bins,(n,i)=>{const h=max?Math.log1p(n)/max*80:0;const w=topFirst.find(w=>i>=w.low&&i<=w.high);return <rect key={i} x={i} y={84-h} width="1" height={h} fill={w?colorFor(w.id):'#849ba7'}/>;})}
      {ordered.map(w=><g key={w.id} stroke={colorFor(w.id)} strokeWidth={w.id===active.id||!windowMode?'2':'1.25'}>
        <line x1={w.low+.5} x2={w.low+.5} y1="0" y2="84" vectorEffect="non-scaling-stroke"/>
        {windowMode&&<line x1={w.high+.5} x2={w.high+.5} y1="0" y2="84" vectorEffect="non-scaling-stroke"/>}
      </g>)}
    </svg>
    <div className="histogram-gray" aria-hidden="true"/>
    <div className="histogram-ticks" aria-hidden="true"><span>0</span><span>64</span><span>128</span><span>192</span><span>255</span></div>
    {windowMode?<div className="histogram-windows">
      <div className="row wrap histogram-window-list" role="group" aria-label="Välj intensitetsfönster">
        {windows.map((w,i)=><button type="button" className={w.id===active.id?'selected':''} key={w.id} aria-pressed={w.id===active.id} onClick={()=>setActiveId(w.id)}>
          <span className="window-swatch" style={{background:colorFor(w.id)}}/>Fönster {i+1}: {w.low}–{w.high}
        </button>)}
      </div>
      <div className="histogram-ranges" key={active.id} style={{'--window-color':colorFor(active.id)}}>
        <label><span>Nedre gräns <output>{active.low}</output></span><input type="range" min="0" max={active.high-1} value={active.low} onChange={e=>setBoundary(active.id,'low',Number(e.target.value))}/></label>
        <label><span>Övre gräns <output>{active.high}</output></span><input type="range" min={active.low+1} max="255" value={active.high} onChange={e=>setBoundary(active.id,'high',Number(e.target.value))}/></label>
      </div>
      <div className="row wrap histogram-window-actions">
        <button type="button" disabled={!canAddWindow} onClick={()=>{const id=addWindow();if(id!==undefined)setActiveId(id);}}>+ Lägg till fönster</button>
        <button type="button" disabled={windows.length===1} onClick={()=>{removeWindow(active.id);setActiveId(windows.find(w=>w.id!==active.id)?.id??0);}}>Ta bort valt fönster</button>
      </div>
      {!canAddWindow&&<p className="hint histogram-hint">{windows.length>=MAX_WINDOWS?`Högst ${MAX_WINDOWS} fönster.`:'Frigör ett intensitetsområde för att lägga till ett fönster.'}</p>}
    </div>:<div className="histogram-ranges">
      <label><span>Tröskelvärde <output>{threshold}</output></span><input type="range" min="0" max="255" value={threshold} onChange={e=>setThreshold(Number(e.target.value))}/></label>
    </div>}
    <p className="hint histogram-hint">{windowMode?'Konturer söks i samtliga markerade intervall. Överlappande fönster räknas som ett. Välj flera konturer för att använda alla delar. Klicka på ett fönster för att justera dess gränser.':'Klicka eller dra i histogrammet för att ändra tröskelvärdet.'} Histogrammets höjd visas logaritmiskt.</p>
  </div>;
}
