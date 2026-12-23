import * as THREE from 'three';

import { bounds } from './polygon.js';
import { modelCoordinates } from './modelCoordinates.js';
export { signedArea, pointInPolygon, bounds } from './polygon.js';

export function toShape(candidate, scale = 1) {
  const outer = candidate.points;
  const bb = bounds(outer);
  const coordinates = modelCoordinates(bb,scale);
  const convert = p => { const {x,y}=coordinates.toModel(p); return new THREE.Vector2(x,y); };
  // Three.js expects the outer ring clockwise and every hole counterclockwise.
  // Marching Squares can stitch either direction; normalize both independently.
  const contour = convertOrdered(outer, convert);
  if (!THREE.ShapeUtils.isClockWise(contour)) contour.reverse();
  const shape = new THREE.Shape(contour);
  for (const hole of candidate.holes || []) {
    if (hole.length < 3) continue;
    const ring = convertOrdered(hole, convert);
    if (THREE.ShapeUtils.isClockWise(ring)) ring.reverse();
    shape.holes.push(new THREE.Path(ring));
  }
  return shape;
}
function convertOrdered(points, convert) { return points.map(convert); }
export function createGeometry(candidate, scale, thickness) {
  if (!candidate || candidate.points.length < 3 || !Number.isFinite(scale) || scale <= 0 ||
      !Number.isFinite(thickness) || thickness <= 0) throw new Error('Ogiltiga mått eller konturer.');
  const geometry = new THREE.ExtrudeGeometry(toShape(candidate, scale), {
    depth: thickness, steps: 1, bevelEnabled: false, curveSegments: 24
  });
  geometry.computeVertexNormals();
  return geometry;
}
export function getSize(candidate, scale) {
  const b = bounds(candidate.points);
  return modelCoordinates(b,scale).size;
}
