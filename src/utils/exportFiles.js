import * as THREE from 'three';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createModelMesh } from './texturedMesh.js';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { asCandidates, selectionBounds } from './contourSelection.js';
import { modelCoordinates } from './modelCoordinates.js';
import { makeIndexedGeometry } from './indexGeometry.js';
import { orientMesh, convertToGLTFCoordinates } from './orientation.js';

function download(data, name, type) {
  const blob = data instanceof Blob ? data : new Blob([data], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url; link.download = name; document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function exportSTL(geometry, up) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial());
  try {
    orientMesh(mesh, up);
    const binary = new STLExporter().parse(mesh, { binary: true });
    download(binary, 'bild-till-3d.stl', 'model/stl');
  } finally { mesh.material.dispose(); }
}
export function createSVG(candidate, scale) {
  const coordinates = modelCoordinates(selectionBounds(candidate),scale), size=coordinates.size;
  const pt = p => {const {x,y}=coordinates.toSVG(p);return `${x.toFixed(4)},${y.toFixed(4)}`;};
  const path = points => 'M ' + points.map(pt).join(' L ') + ' Z';
  const paths=asCandidates(candidate).map(region=>{
    const d=[path(region.points), ...(region.holes||[]).map(path)].join(' ');
    return `<path d="${d}" fill="black" fill-rule="evenodd"/>`;
  }).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width.toFixed(3)}mm" height="${size.height.toFixed(3)}mm" viewBox="0 0 ${size.width.toFixed(4)} ${size.height.toFixed(4)}">${paths}</svg>`;
}
export function exportSVG(candidate, scale) {
  download(createSVG(candidate,scale), 'bild-till-3d.svg', 'image/svg+xml');
}

export async function exportGLB(geometry, candidate, scale, raster, sideColor, up, maxTextureSize = 0, textureBack = false) {
  const model = createModelMesh(geometry, candidate, scale, raster, sideColor, maxTextureSize, textureBack);
  let indexed;
  try {
    indexed = makeIndexedGeometry(model.mesh.geometry);
    model.mesh.geometry = indexed;
    // glTF uses meters and Y-up, whereas the existing STL geometry uses mm and Z-up.
    orientMesh(model.mesh, up);
    convertToGLTFCoordinates(model.mesh);
    const binary = await new GLTFExporter().parseAsync(model.mesh, {binary:true});
    download(binary, 'bild-till-3d.glb', 'model/gltf-binary');
  } finally { indexed?.dispose(); model.dispose(); }
}
