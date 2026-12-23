import { useMemo, useRef, useState } from 'react';
import { nextWindow } from '../utils/intensityWindows.js';

export function useSegmentationSettings() {
  const [threshold, setThreshold] = useState(130);
  const [minArea, setMinArea] = useState(80);
  const [mode, setMode] = useState('threshold');
  const [windows, setWindows] = useState([{id:0,low:80,high:180}]);
  const nextId=useRef(1);
  const setBoundary=(id,handle,value)=>setWindows(current=>current.map(item=>{
    if(item.id!==id)return item;
    const v=Math.max(0,Math.min(255,Math.round(value)));
    return handle==='low'?{...item,low:Math.min(v,item.high-1)}:{...item,high:Math.max(v,item.low+1)};
  }));
  const available=useMemo(()=>nextWindow(windows),[windows]);
  const addWindow=()=>{
    if(!available)return;
    const id=nextId.current++;
    setWindows(current=>[...current,{id,...available}]);
    return id;
  };
  const removeWindow=id=>setWindows(current=>current.length>1?current.filter(w=>w.id!==id):current);
  return {
    mode,setMode,threshold,setThreshold,minArea,setMinArea,
    windows,setBoundary,addWindow,removeWindow,canAddWindow:!!available,
    activeWindows:mode==='window'?windows:null,
  };
}
