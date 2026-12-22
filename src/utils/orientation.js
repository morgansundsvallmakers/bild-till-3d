import * as THREE from 'three';

// Directions refer to the original image/geometry. STL and the preview use Z-up.
export const DEFAULT_UP = 'top';
export const UP_OPTIONS = [
  { value: 'top', label: 'Plant (standard)' },
  { value: 'imageTop', label: 'Bildens överkant' },
  { value: 'imageBottom', label: 'Bildens underkant' },
  { value: 'imageLeft', label: 'Bildens vänsterkant' },
  { value: 'imageRight', label: 'Bildens högerkant' },
  { value: 'bottom', label: 'Plant, upp och ned' },
];

export function orientMesh(mesh, up = DEFAULT_UP) {
  switch (up) {
    case 'imageTop': mesh.rotation.x = Math.PI / 2; break;
    case 'imageBottom': mesh.rotation.x = -Math.PI / 2; break;
    case 'imageLeft': mesh.rotation.y = Math.PI / 2; break;
    case 'imageRight': mesh.rotation.y = -Math.PI / 2; break;
    case 'bottom': mesh.rotation.x = Math.PI; break;
    default: mesh.rotation.set(0, 0, 0);
  }
  // Keep the original default origin; place rotated models in positive coordinates.
  mesh.updateMatrixWorld(true);
  if (up !== DEFAULT_UP) {
    const box = new THREE.Box3().setFromObject(mesh);
    mesh.position.sub(box.min);
    mesh.updateMatrixWorld(true);
  }
  return mesh;
}

export function convertToGLTFCoordinates(mesh) {
  // A proper rotation preserves face winding, normals and UVs.
  const rotation = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
  mesh.quaternion.premultiply(rotation);
  mesh.position.applyQuaternion(rotation).multiplyScalar(0.001);
  mesh.scale.multiplyScalar(0.001);
  mesh.updateMatrixWorld(true);
  return mesh;
}
