import { useState } from 'react';

// Window settings are stored as a list, although the current UI edits one.
export function useSegmentationSettings() {
  const [threshold, setThreshold] = useState(130);
  const [minArea, setMinArea] = useState(80);
  const [mode, setMode] = useState('threshold');
  const [windows, setWindows] = useState([{low:80,high:180}]);
  const {low:windowLow,high:windowHigh} = windows[0];
  const setLow = low => setWindows(current => current.map((item,i) => i===0 ? {...item,low} : item));
  const setHigh = high => setWindows(current => current.map((item,i) => i===0 ? {...item,high} : item));
  return {
    mode, setMode, threshold, setThreshold, minArea, setMinArea,
    windowLow, windowHigh, setLow, setHigh,
    low: mode==='window'?windowLow:threshold,
    high: mode==='window'?windowHigh:null,
  };
}
