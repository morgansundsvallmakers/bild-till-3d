import * as THREE from 'three';

// Only for this app's non-indexed extrusion geometry. Match all attributes
// exactly, not just position, so UV seams and sharp normals remain intact.
export function makeIndexedGeometry(source) {
  if (source.index) return source.clone();
  const names = Object.keys(source.attributes);
  const attrs = names.map(name => source.getAttribute(name));
  const count = source.getAttribute('position').count;
  const arrays = attrs.map(a => new a.array.constructor(a.array.length));
  const byVertex = new Map(), indices = new Array(count);
  let unique = 0;

  for (let i = 0; i < count; i++) {
    const values = [];
    for (const attr of attrs) {
      for (let k = 0; k < attr.itemSize; k++) values.push(attr.array[i * attr.itemSize + k]);
    }
    const key = values.join(',');
    let index = byVertex.get(key);
    if (index === undefined) {
      index = unique++;
      byVertex.set(key, index);
      for (let j = 0; j < attrs.length; j++) {
        const a = attrs[j];
        arrays[j].set(a.array.subarray(i * a.itemSize, (i + 1) * a.itemSize), index * a.itemSize);
      }
    }
    indices[i] = index;
  }

  const result = new THREE.BufferGeometry();
  for (let j = 0; j < attrs.length; j++) {
    const a = attrs[j];
    result.setAttribute(names[j], new THREE.BufferAttribute(arrays[j].slice(0, unique * a.itemSize), a.itemSize, a.normalized));
  }
  result.setIndex(indices);
  // Index order equals original vertex order, including material boundaries.
  for (const group of source.groups) result.addGroup(group.start, group.count, group.materialIndex);
  result.setDrawRange(source.drawRange.start, source.drawRange.count);
  return result;
}

export function countTriangles(geometry) {
  return Math.floor((geometry.index?.count ?? geometry.getAttribute('position').count) / 3);
}
