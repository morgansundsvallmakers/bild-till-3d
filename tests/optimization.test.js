import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as THREE from 'three';
import { cleanRing, cleanCandidate } from '../src/utils/contourCleanup.js';
import { createGeometry, bounds, signedArea } from '../src/utils/geometry.js';
import { makeIndexedGeometry, countTriangles } from '../src/utils/indexGeometry.js';
import { createModelMesh, setTextureGroups } from '../src/utils/texturedMesh.js';
import { textureDimensions } from '../src/utils/textureResolution.js';

const p = (x,y) => ({x,y});
const close = (a,b,tol=1e-6) => assert.ok(Math.abs(a-b) <= tol, `${a} != ${b}`);

test('closed ring cleanup preserves corners, seam, and a tiny notch', () => {
  const ring = [p(5,0),p(10,0),p(10,10),p(6,10),p(5,9.9999),p(4,10),p(0,10),p(0,0),p(5,0)];
  const result = cleanRing(ring);
  assert.equal(result.length,7);
  assert.deepEqual(bounds(result),bounds(ring));
  close(signedArea(result),signedArea(ring));
  assert.ok(result.includes(ring[4]));
  assert.equal(ring.length,9);
  // A local backtrack is not a redundant point.
  const reversal = [p(0,0),p(3,0),p(2,0),p(2,3),p(0,3)];
  assert.deepEqual(cleanRing(reversal),reversal);
});

test('Marching Squares rectangle shrinks from 11612 to 28 triangles, unchanged bounds', () => {
  const context = vm.createContext({ self:{postMessage(){}} });
  vm.runInContext(fs.readFileSync(new URL('../src/workers/opencv.worker.js',import.meta.url),'utf8'),context);
  const w = 831, h = 904, pixels = new Uint8ClampedArray(w*h*4);
  for(let y=22;y<882;y++)for(let x=119;x<711;x++){
    const i=(y*w+x)*4;pixels[i]=pixels[i+1]=pixels[i+2]=pixels[i+3]=255;
  }
  const points=context.marchingSquares(pixels,w,h,130)[0];
  const candidate={points,holes:[]}, cleaned=cleanCandidate(candidate);
  const original=createGeometry(candidate,199/592,5), result=createGeometry(cleaned,199/592,5);
  assert.equal(countTriangles(original),11612);
  assert.equal(countTriangles(result),28);
  assert.equal(cleaned.points.length,8);
  original.computeBoundingBox();result.computeBoundingBox();
  assert.ok(original.boundingBox.equals(result.boundingBox));
  original.dispose();result.dispose();
});

test('small hole and narrow feature retain their bounds, area and extrusion volume', () => {
  const points=[p(0,0),p(10,0),p(20,0),p(20,20),p(10.0001,20),p(10.0001,19),p(10,19),p(10,20),p(0,20)];
  const hole=[p(1,1),p(1.05,1),p(1.1,1),p(1.1,1.1),p(1,1.1)];
  const candidate={points,holes:[hole]}, clean=cleanCandidate(candidate);
  assert.equal(clean.holes.length,1);
  assert.equal(clean.holes[0].length,4);
  assert.deepEqual(bounds(clean.holes[0]),bounds(hole));
  assert.deepEqual(bounds(clean.points),bounds(points));
  close(signedArea(clean.points),signedArea(points));
  close(signedArea(clean.holes[0]),signedArea(hole));
  const result=createGeometry(clean,1,5), orig=createGeometry(candidate,1,5);
  const volume = g => {
    const pos=g.attributes.position;let sum=0;
    for(let i=0;i<pos.count;i+=3){
      const a=new THREE.Vector3().fromBufferAttribute(pos,i),b=new THREE.Vector3().fromBufferAttribute(pos,i+1),c=new THREE.Vector3().fromBufferAttribute(pos,i+2);
      sum+=a.dot(b.cross(c))/6;
    }
    return Math.abs(sum);
  };
  close(volume(result),volume(orig),1e-4);
  close(volume(result),(Math.abs(signedArea(points))-Math.abs(signedArea(hole)))*5,1e-4);
  result.dispose();orig.dispose();
});

test('indexing preserves every position, normal, UV, triangle and material group', () => {
  const candidate={points:[p(15,30),p(70,30),p(70,90),p(15,90)],holes:[[p(30,40),p(40,40),p(40,50),p(30,50)]]};
  const geometry=createGeometry(candidate,2,5);
  const raster={canvas:{width:100,height:120},width:100,height:120};
  const model=createModelMesh(geometry,candidate,2,raster);
  const original=model.mesh.geometry, indexed=makeIndexedGeometry(original), expanded=indexed.toNonIndexed();
  assert.equal(countTriangles(indexed),countTriangles(original));
  assert.ok(indexed.attributes.position.count < original.attributes.position.count);
  assert.deepEqual(indexed.groups,original.groups);
  for(const name of Object.keys(original.attributes)){
    assert.ok(expanded.attributes[name].array.every((v,i)=>v===original.attributes[name].array[i]),name);
  }
  // UV references the complete raster, not just the contour or resized texture.
  const pos=original.attributes.position,uv=original.attributes.uv;
  for(let i=0;i<pos.count;i++){
    close(uv.getX(i),(15+pos.getX(i)/2)/100);
    close(uv.getY(i),1-(90-pos.getY(i)/2)/120);
  }
  expanded.dispose();indexed.dispose();model.dispose();geometry.dispose();
});

test('texture sizing preserves aspect ratio, never enlarges and keeps original at zero', () => {
  assert.deepEqual(textureDimensions(831,904,512),{width:471,height:512});
  assert.deepEqual(textureDimensions(831,904,256),{width:235,height:256});
  assert.deepEqual(textureDimensions(831,904,1024),{width:831,height:904});
  assert.deepEqual(textureDimensions(831,904,0),{width:831,height:904});
  assert.deepEqual(textureDimensions(1,1800,256),{width:1,height:256});
});

test('GLB pipeline uses indexed geometry, unchanged UVs and resized texture canvas', async () => {
  // Mock only DOM/canvas I/O in Node; run the actual Three.js exporter.
  const { exportGLB } = await import('../src/utils/exportFiles.js');
  const { deflateSync, crc32 } = await import('node:zlib');
  const rendered = [];
  class Canvas {
    constructor(width=1,height=1) { this.width=width;this.height=height; }
    getContext() { return {translate(){},scale(){},drawImage:(source,x,y,w,h)=>rendered.push([source.width,source.height,w,h])}; }
    toBlob(callback) {
      const chunk = (type,data) => {
        const name=Buffer.from(type),len=Buffer.alloc(4),crc=Buffer.alloc(4);
        len.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([name,data])));
        return Buffer.concat([len,name,data,crc]);
      };
      const header=Buffer.alloc(13);header.writeUInt32BE(this.width);header.writeUInt32BE(this.height,4);header[8]=8;header[9]=6;
      const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(Buffer.alloc(this.height*(this.width*4+1)))),chunk('IEND',Buffer.alloc(0))]);
      callback(new Blob([png],{type:'image/png'}));
    }
  }
  let blob;
  const oldDocument=globalThis.document,oldCanvas=globalThis.HTMLCanvasElement,oldReader=globalThis.FileReader;
  const oldCreate=URL.createObjectURL,oldRevoke=URL.revokeObjectURL;
  globalThis.HTMLCanvasElement=Canvas;
  globalThis.document={createElement:tag=>tag==='canvas'?new Canvas():{click(){},remove(){}},body:{appendChild(){}}};
  globalThis.FileReader=class { async readAsArrayBuffer(value){this.result=await value.arrayBuffer();this.onloadend?.();} };
  URL.createObjectURL=value=>{blob=value;return 'blob:test';};URL.revokeObjectURL=()=>{};
  const candidate={points:[p(15,30),p(70,30),p(70,90),p(15,90)],holes:[[p(30,40),p(40,40),p(40,50),p(30,50)]]};
  const geometry=createGeometry(candidate,2,5);
  const raster={canvas:new Canvas(831,904),width:831,height:904};
  try {
    let baseline;
    for(const [max,textureBack] of [[0,false],[512,false],[256,false],[512,true]]){
      await exportGLB(geometry,candidate,2,raster,'#808080','imageTop',max,textureBack);
      const glb=Buffer.from(await blob.arrayBuffer()),jsonLength=glb.readUInt32LE(12);
      const doc=JSON.parse(glb.subarray(20,20+jsonLength).toString());
      const imageView=doc.bufferViews[doc.images[0].bufferView],imageOffset=20+jsonLength+8+(imageView.byteOffset||0);
      const dims=textureDimensions(831,904,max);
      assert.equal(glb.readUInt32BE(imageOffset+16),dims.width);
      assert.equal(glb.readUInt32BE(imageOffset+20),dims.height);
      const primitives=doc.meshes[0].primitives,accessors=doc.accessors;
      assert.equal(primitives.length,textureBack?2:3);
      assert.equal(doc.images.length,1);
      assert.equal(doc.textures.length,1);
      const texturedTriangles=primitives.filter(p=>doc.materials[p.material].pbrMetallicRoughness.baseColorTexture).reduce((sum,p)=>sum+accessors[p.indices].count/3,0);
      assert.equal(texturedTriangles,textureBack?geometry.groups[0].count/3:geometry.groups[0].count/6);
      assert.equal(primitives.reduce((sum,p)=>sum+accessors[p.indices].count/3,0),countTriangles(geometry));
      assert.ok(accessors[primitives[0].attributes.POSITION].count<geometry.attributes.position.count);
      const uv=accessors[primitives[0].attributes.TEXCOORD_0],view=doc.bufferViews[uv.bufferView];
      const start=20+jsonLength+8+(view.byteOffset||0)+(uv.byteOffset||0),bytes=glb.subarray(start,start+view.byteLength);
      const current={uv:Buffer.from(bytes),matrix:doc.nodes[0].matrix};
      if(baseline)assert.deepEqual(current,baseline);else baseline=current;
      assert.equal(raster.canvas.width,831);assert.equal(raster.canvas.height,904);
    }
    assert.ok(rendered.some(row=>row.join(',')==='831,904,471,512'));
    assert.ok(rendered.some(row=>row.join(',')==='831,904,235,256'));
  } finally {
    geometry.dispose();globalThis.document=oldDocument;globalThis.HTMLCanvasElement=oldCanvas;globalThis.FileReader=oldReader;
    URL.createObjectURL=oldCreate;URL.revokeObjectURL=oldRevoke;
  }
});

test('back texture shares UVs and keeps wall triangles solid even for thin shapes', () => {
  const candidate={points:[p(15,30),p(70,30),p(50,90),p(15,80)],holes:[]};
  const geometry=createGeometry(candidate,2,0.0000005);
  const raster={canvas:{width:100,height:120},width:100,height:120};
  const model=createModelMesh(geometry,candidate,2,raster);
  const geo=model.mesh.geometry, pos=geo.attributes.position;
  const uv=geo.attributes.uv.array.slice();
  function verify(back){
    const top=geo.boundingBox.max.z,bottom=geo.boundingBox.min.z;
    for(const group of geo.groups)for(let i=group.start;i<group.start+group.count;i+=3){
      const on=z=>[i,i+1,i+2].every(j=>pos.getZ(j)===z);
      assert.equal(group.materialIndex,on(top)||(back&&on(bottom))?0:1);
    }
    assert.equal(countTriangles(geo),countTriangles(geometry));
    assert.deepEqual(geo.attributes.uv.array,uv);
  }
  verify(false);setTextureGroups(geo,true);verify(true);setTextureGroups(geo,false);verify(false);
  model.dispose();geometry.dispose();
});
