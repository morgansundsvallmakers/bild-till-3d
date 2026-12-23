import * as THREE from 'three';
import { selectionBounds } from './contourSelection.js';
import { modelCoordinates } from './modelCoordinates.js';
import { resizeTextureCanvas } from './textureResolution.js';

// ExtrudeGeometry is non-indexed. Assign the same material to either cap;
// side walls retain their solid color, even for very thin models.
export function setTextureGroups(geo, textureBack = false) {
  const pos = geo.getAttribute('position');
  if (!geo.boundingBox) geo.computeBoundingBox();
  const top = geo.boundingBox.max.z, bottom = geo.boundingBox.min.z;
  geo.clearGroups();
  let start = 0, last = -1;
  for (let i=0;i<pos.count;i+=3) {
    const onPlane = z => pos.getZ(i) === z && pos.getZ(i+1) === z && pos.getZ(i+2) === z;
    const material = onPlane(top) || (textureBack && onPlane(bottom)) ? 0 : 1;
    if (material !== last) {
      if (i > start) geo.addGroup(start, i-start, last);
      start = i; last = material;
    }
  }
  if (pos.count > start) geo.addGroup(start,pos.count-start,last);
}

// Geometry coordinates are mm, with image Y inverted and origin at the contour bounds.
export function createModelMesh(geometry, candidate, scale, raster, sideColor = '#808080', maxTextureSize = 0, textureBack = false) {
  const canvas = raster && candidate ? resizeTextureCanvas(raster.canvas, maxTextureSize) : null;
  const solid = new THREE.MeshStandardMaterial({ color: '#7de0d0', metalness: 0.12, roughness: 0.5, side: THREE.DoubleSide });
  if (!raster || !candidate) return { mesh: new THREE.Mesh(geometry, solid), dispose: () => solid.dispose() };
  solid.dispose();
  const geo = geometry.clone();
  const pos = geo.getAttribute('position');
  const coordinates = modelCoordinates(selectionBounds(candidate),scale);
  const uv = new Float32Array(pos.count * 2);
  setTextureGroups(geo, textureBack);
  // Identical UVs on both caps match even asymmetric contours. From the
  // reverse side the image appears mirrored, without duplicating its data.
  for (let j=0;j<pos.count;j++) {
    const {x,y}=coordinates.toImage(pos.getX(j),pos.getY(j));
    uv[2*j] = x/raster.width;
    uv[2*j+1] = 1 - y/raster.height;
  }
  geo.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const face = new THREE.MeshStandardMaterial({map:texture,color:0xffffff,roughness:1,metalness:0});
  const side = new THREE.MeshStandardMaterial({color:sideColor,roughness:0.8,metalness:0});
  return {mesh:new THREE.Mesh(geo,[face,side]),dispose:()=>{geo.dispose();texture.dispose();face.dispose();side.dispose();}};
}
