import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { countTriangles } from '../utils/indexGeometry.js';
import { createModelMesh, setTextureGroups } from '../utils/texturedMesh.js';
import { orientMesh, UP_OPTIONS } from '../utils/orientation.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
export default function ModelViewer({ geometry, raster, candidate, scale, sideColor, up, setUp, toleranceMM, setToleranceMM, simplification, textureBack }) {
  const host = useRef(null);
  const texturedGeometry = useRef(null);
  useEffect(() => {
    if (!geometry || !host.current) return;
    const node = host.current, width = node.clientWidth || 600, height = node.clientHeight || 360;
    const scene = new THREE.Scene(); scene.background = new THREE.Color('#152a38');
    const camera = new THREE.PerspectiveCamera(45, width/height, 0.01, 100000);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(width, height); node.appendChild(renderer.domElement);
    const model = createModelMesh(geometry, candidate, scale, raster, sideColor);
    texturedGeometry.current = raster && candidate ? model.mesh.geometry : null;
    const mesh = orientMesh(model.mesh, up); scene.add(mesh);
    const box = new THREE.Box3().setFromObject(mesh), center = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    mesh.position.sub(center);
    const largest = Math.max(size.x,size.y,size.z,1);
    camera.up.set(0,0,1);
    // Start on the textured side for every upright orientation.
    const viewX = up === 'imageRight' ? -1 : 1;
    const viewY = up === 'imageBottom' ? 1 : -1;
    camera.position.set(viewX*largest*1.4, viewY*largest*2.0, largest*1.5);
    const arrowLength = Math.max(size.z, largest * 0.3);
    const arrow = new THREE.ArrowHelper(new THREE.Vector3(0,0,1),
      new THREE.Vector3(viewX*(size.x/2 + largest*0.12), viewY*size.y/2, -size.z/2),
      arrowLength, 0xffd373, largest*0.10, largest*0.065);
    scene.add(arrow);
    camera.lookAt(0,0,0); camera.near=Math.max(0.001,largest/1000);camera.far=largest*100;camera.updateProjectionMatrix();
    const controls = new OrbitControls(camera, renderer.domElement); controls.enableDamping=true;
    scene.add(new THREE.AmbientLight('#ffffff',1.3));
    const light = new THREE.DirectionalLight('#ffffff',2); light.position.set(3,5,8);scene.add(light);
    let frame, stopped=false;
    function draw(){ if(stopped)return;frame=requestAnimationFrame(draw);controls.update();renderer.render(scene,camera); }
    draw();
    const observer=new ResizeObserver(()=>{if(!node.isConnected)return; const w=node.clientWidth||600,h=node.clientHeight||360;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h);});
    observer.observe(node);
    return ()=>{texturedGeometry.current=null;stopped=true;cancelAnimationFrame(frame);observer.disconnect();controls.dispose();renderer.dispose();model.dispose();arrow.dispose();renderer.domElement.remove();};
  },[geometry,raster,candidate,scale,sideColor,up]);
  // Changing only the rear material should not reset the orbit camera.
  useEffect(() => {
    if (texturedGeometry.current) setTextureGroups(texturedGeometry.current, textureBack);
  }, [geometry,raster,candidate,scale,sideColor,up,textureBack]);
  return <section className="panel"><h2>4. 3D-modell</h2><p>Dra för att rotera och använd mushjulet eller två fingrar för att zooma.</p>
    <div className="orientation-controls"><label htmlFor="model-up">Uppåtriktning</label><select id="model-up" value={up} onChange={e=>setUp(e.target.value)} disabled={!geometry}>{UP_OPTIONS.map(option=><option key={option.value} value={option.value}>{option.label}</option>)}</select>{geometry&&<span className="hint">Den gula pilen visar uppåt vid STL- och GLB-export.</span>}</div>
    <div className="orientation-controls">
      <label htmlFor="contour-tolerance">Konturförenkling</label>
      <select id="contour-tolerance" value={toleranceMM} onChange={e=>setToleranceMM(Number(e.target.value))} disabled={!candidate}>
        <option value={0}>Ingen formförändring (0 mm)</option>
        <option value={0.1}>0,1 mm</option>
        <option value={0.25}>0,25 mm</option>
        <option value={0.5}>0,5 mm</option>
        <option value={1}>1 mm</option>
      </select>
      <span className="hint">Maximal konturavvikelse. Gäller STL, SVG och GLB. Välj 0 mm för att bevara originalformen.</span>
      {simplification.limited&&<span className="hint" role="status">{simplification.appliedMM>0?'Förenklingen begränsades till '+simplification.appliedMM.toLocaleString('sv-SE')+' mm för att bevara konturer och hål.':'Ingen ytterligare förenkling kunde verifieras. Konturen har behållits.'}</span>}
    </div>
    <div className="viewer" ref={host}>{!geometry && <p>Välj minst en kontur för att se modellen.</p>}</div>{geometry&&<p className="hint">Antal trianglar: {countTriangles(geometry).toLocaleString('sv-SE')}</p>}</section>;
}
