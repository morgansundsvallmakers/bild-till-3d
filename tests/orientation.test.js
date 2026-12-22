import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { STLExporter } from 'three/addons/exporters/STLExporter.js';
import { STLLoader } from 'three/addons/loaders/STLLoader.js';
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js';
import { createGeometry } from '../src/utils/geometry.js';
import { orientMesh, convertToGLTFCoordinates } from '../src/utils/orientation.js';

// GLTFExporter uses the browser FileReader even for untextured models.
globalThis.FileReader ??= class {
  async readAsArrayBuffer(blob) {
    this.result = await blob.arrayBuffer();
    this.onloadend?.();
  }
};

const candidate = { points: [{x:0,y:0},{x:30,y:0},{x:30,y:20},{x:0,y:20}] };
const geometry = createGeometry(candidate, 1, 5);
const original = geometry.attributes.position.array.slice();
const close = (actual, expected, tolerance = 1e-5) => {
  actual.forEach((v, i) => assert.ok(Math.abs(v-expected[i]) < tolerance, `${actual} != ${expected}`));
};
const cases = [
  ['top', [0,0,1], [30,20,5]],
  ['bottom', [0,0,-1], [30,20,5]],
  ['imageTop', [0,1,0], [30,5,20]],
  ['imageBottom', [0,-1,0], [30,5,20]],
  ['imageLeft', [-1,0,0], [5,20,30]],
  ['imageRight', [1,0,0], [5,20,30]],
];

for (const [up,direction,dimensions] of cases) {
  test(up + ': STL and GLB orientations and dimensions', async () => {
    const mesh = orientMesh(new THREE.Mesh(geometry), up);
    close(new THREE.Vector3(...direction).applyQuaternion(mesh.quaternion).toArray(), [0,0,1]);
    const stl = new STLExporter().parse(mesh, {binary:true});
    const parsed = new STLLoader().parse(stl.buffer);
    parsed.computeBoundingBox();
    close(parsed.boundingBox.min.toArray(), [0,0,0]);
    close(parsed.boundingBox.getSize(new THREE.Vector3()).toArray(), dimensions);
    parsed.dispose();

    convertToGLTFCoordinates(mesh);
    const glb = await new GLTFExporter().parseAsync(mesh, {binary:true});
    const view = new DataView(glb);
    const jsonLength = view.getUint32(12,true);
    const json = JSON.parse(new TextDecoder().decode(new Uint8Array(glb,20,jsonLength)));
    const matrix = new THREE.Matrix4().fromArray(json.nodes[0].matrix ?? new THREE.Matrix4().identity().toArray());
    const pos = new THREE.Vector3(), rotation = new THREE.Quaternion(), scale = new THREE.Vector3();
    matrix.decompose(pos, rotation, scale);
    close(new THREE.Vector3(...direction).applyQuaternion(rotation).toArray(), [0,1,0]);
    close(scale.toArray(), [0.001,0.001,0.001]);
    geometry.computeBoundingBox();
    const box = geometry.boundingBox.clone().applyMatrix4(matrix);
    close(box.getSize(new THREE.Vector3()).toArray(), [dimensions[0], dimensions[2], dimensions[1]].map(v=>v*0.001));
    assert.ok(Math.abs(box.min.y) < 1e-6);
    assert.deepEqual(geometry.attributes.position.array, original);
    mesh.material.dispose();
  });
}
