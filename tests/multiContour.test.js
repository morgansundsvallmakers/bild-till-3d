import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { createGeometry,getSize } from '../src/utils/geometry.js';
import { createSVG,exportSTL,exportGLB } from '../src/utils/exportFiles.js';
import { createModelMesh } from '../src/utils/texturedMesh.js';
import { countTriangles } from '../src/utils/indexGeometry.js';
import { simplifySelection,simplifyCandidate } from '../src/utils/contourSimplification.js';
import { pointInPolygon } from '../src/utils/polygon.js';
import { cleanCandidate } from '../src/utils/contourCleanup.js';
import { marchingSquares } from '../src/workers/marchingSquares.js';
import { buildCandidates } from '../src/workers/contourTopology.js';

const p=(x,y)=>({x,y});
const rect=(x,y,w,h)=>[p(x,y),p(x+w,y),p(x+w,y+h),p(x,y+h)];
const region=(points,holes=[])=>({points,holes});
const selection=[region(rect(10,20,20,30),[rect(15,25,5,5)]),region(rect(50,60,10,10))];
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} != ${b}`);

test('separated regions use one calibrated coordinate system and preserve the gap and hole',()=>{
  const geometry=createGeometry(selection,2,5);
  geometry.computeBoundingBox();
  assert.deepEqual(getSize(selection,2),{width:100,height:100});
  assert.deepEqual(geometry.boundingBox.min.toArray(),[0,0,0]);
  assert.deepEqual(geometry.boundingBox.max.toArray(),[100,100,5]);
  const pos=geometry.attributes.position;
  let area=0;
  for(let i=0;i<pos.count;i+=3){
    const a=new THREE.Vector3().fromBufferAttribute(pos,i),b=new THREE.Vector3().fromBufferAttribute(pos,i+1),c=new THREE.Vector3().fromBufferAttribute(pos,i+2);
    assert.ok([a,b,c].every(v=>v.x<=40)||[a,b,c].every(v=>v.x>=80));
    if(a.z===5&&b.z===5&&c.z===5)area+=b.sub(a).cross(c.sub(a)).length()/2;
  }
  close(area,(600-25+100)*4);
  assert.equal(countTriangles(geometry),44);
  geometry.dispose();
});

test('SVG exports separate paths in one viewBox, with the original relative positions',()=>{
  const svg=createSVG(selection,2);
  assert.match(svg,/width="100.000mm" height="100.000mm"/);
  assert.equal((svg.match(/<path /g)||[]).length,2);
  assert.match(svg,/M 10\.0000,10\.0000/); // hole
  assert.match(svg,/M 80\.0000,80\.0000/); // second outer
  assert.equal(createSVG([selection[0]],2),createSVG(selection[0],2));
});

test('UVs refer to the full image for every selected part, on both caps',()=>{
  const geometry=createGeometry(selection,2,5);
  const model=createModelMesh(geometry,selection,2,{width:200,height:200,canvas:{width:200,height:200}},'#808080',0,true);
  const geo=model.mesh.geometry,pos=geo.attributes.position,uv=geo.attributes.uv;
  for(let i=0;i<pos.count;i++){
    close(uv.getX(i),(10+pos.getX(i)/2)/200);
    close(uv.getY(i),1-(70-pos.getY(i)/2)/200);
  }
  for(const g of geo.groups)for(let i=g.start;i<g.start+g.count;i+=3){
    const cap=[i,i+1,i+2].every(j=>pos.getZ(j)===0)||[i,i+1,i+2].every(j=>pos.getZ(j)===5);
    assert.equal(g.materialIndex,cap?0:1);
  }
  model.dispose();geometry.dispose();
});

test('simplification cannot fill a notch occupied by a different region',()=>{
  const outer=region([p(0,0),p(4,0),p(4,1),p(6,1),p(6,0),p(10,0),p(10,10),p(0,10)]);
  const island=region(rect(4.4,0.2,1.2,0.6));
  assert.ok(pointInPolygon(island.points[0],simplifyCandidate(outer,1,2).candidate.points));
  const result=simplifySelection([outer,island],1,2);
  assert.ok(result.limited);
  assert.ok(result.candidate[1].points.every(v=>!pointInPolygon(v,result.candidate[0].points)));
  assert.deepEqual(getSize(result.candidate,1),getSize([outer,island],1));
});

test('actual segmentation preserves disconnected regions, holes and an island in a hole',()=>{
  const w=80,h=50,pixels=new Uint8ClampedArray(w*h*4);
  function paint(x0,y0,x1,y1,v){for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
    const i=(y*w+x)*4;pixels[i]=pixels[i+1]=pixels[i+2]=v;pixels[i+3]=255;
  }}
  paint(5,5,45,45,255);paint(10,10,40,40,0);paint(20,20,30,30,255);paint(60,12,70,22,255);
  const candidates=buildCandidates(marchingSquares(pixels,w,h,128),1).map(cleanCandidate);
  assert.equal(candidates.length,3);
  assert.equal(candidates[0].holes.length,1);
  const simplified=simplifySelection(candidates,1,1);
  assert.equal(simplified.candidate.length,3);
  assert.equal(simplified.candidate[0].holes.length,1);
  assert.deepEqual(getSize(simplified.candidate,1),getSize(candidates,1));
  assert.equal(simplified.limited,false);
  const model=createGeometry(simplified.candidate,1,5);
  assert.ok(countTriangles(model)>0);
  model.dispose();
});

test('actual STL and GLB exporters include all selected triangles',async()=>{
  const geometry=createGeometry(selection,2,5);
  let blob;
  const oldDoc=globalThis.document,oldReader=globalThis.FileReader,oldCreate=URL.createObjectURL,oldRevoke=URL.revokeObjectURL;
  globalThis.document={createElement:()=>({click(){},remove(){}}),body:{appendChild(){}}};
  globalThis.FileReader=class { async readAsArrayBuffer(value){this.result=await value.arrayBuffer();this.onloadend?.();} };
  URL.createObjectURL=value=>{blob=value;return 'blob:test';};URL.revokeObjectURL=()=>{};
  try{
    exportSTL(geometry,'top');
    const stl=Buffer.from(await blob.arrayBuffer());
    assert.equal(stl.readUInt32LE(80),countTriangles(geometry));
    await exportGLB(geometry,selection,2,null,'#808080','imageTop');
    const glb=Buffer.from(await blob.arrayBuffer());
    const doc=JSON.parse(glb.subarray(20,20+glb.readUInt32LE(12)).toString());
    assert.equal(doc.meshes[0].primitives.reduce((n,prim)=>n+doc.accessors[prim.indices].count/3,0),countTriangles(geometry));
  }finally{
    geometry.dispose();globalThis.document=oldDoc;globalThis.FileReader=oldReader;
    URL.createObjectURL=oldCreate;URL.revokeObjectURL=oldRevoke;
  }
});
