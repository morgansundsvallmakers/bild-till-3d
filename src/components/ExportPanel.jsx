import { useState } from 'react';
import { textureDimensions } from '../utils/textureResolution.js';
import { exportSTL, exportSVG, exportGLB } from '../utils/exportFiles.js';
export default function ExportPanel({ candidate, geometry, scale, raster, sideColor, up, maxTextureSize, setMaxTextureSize, textureBack }) {
  const [busy,setBusy]=useState(false), [error,setError]=useState('');
  async function saveGLB(){setBusy(true);setError('');try{await exportGLB(geometry,candidate,scale,raster,sideColor,up,maxTextureSize,textureBack);}catch(err){setError(err.message||String(err));}finally{setBusy(false);}}
  const textureSize = raster && textureDimensions(raster.width, raster.height, maxTextureSize);
  return <section className="panel">
    <h2>Export</h2><p>STL för 3D-utskrift, SVG för exempelvis Inkscape och Carbide Create.</p>
    {raster && <div className="orientation-controls">
      <label htmlFor="max-texture-size">Maximal texturupplösning (GLB)</label>
      <select id="max-texture-size" value={maxTextureSize} onChange={e=>setMaxTextureSize(Number(e.target.value))} disabled={busy}>
        <option value={0}>Oförändrad</option>
        <option value={1024}>1 024 pixlar</option>
        <option value={512}>512 pixlar</option>
        <option value={256}>256 pixlar</option>
      </select>
      <span className="hint">Textur vid export: {textureSize.width} × {textureSize.height} pixlar</span>
    </div>}
    <div className="row wrap">
      <button className="primary" disabled={!geometry} onClick={()=>exportSTL(geometry,up)}>Ladda ner STL</button>
      <button disabled={!candidate} onClick={()=>exportSVG(candidate,scale)}>Ladda ner SVG</button>
    <button disabled={!geometry||busy} onClick={saveGLB}>{busy?'Skapar GLB…':'Ladda ner GLB'}</button>
    </div>{error&&<p role="alert">GLB-export: {error}</p>}<p className="hint">GLB använder meter och kan innehålla en inbäddad bildtextur.</p><p className="hint">STL saknar lagrade måttenheter. Modellen är avsedd att tolkas som millimeter i din slicer. Kontrollera måtten före tillverkning.</p>
  </section>;
}
