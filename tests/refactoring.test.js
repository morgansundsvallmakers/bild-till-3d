import test from 'node:test';
import assert from 'node:assert/strict';
import { modelCoordinates } from '../src/utils/modelCoordinates.js';
import { createSVG } from '../src/utils/exportFiles.js';

test('model, texture and SVG use the same origin and calibrated scale',()=>{
  const coords=modelCoordinates({minX:10,minY:20,maxX:110,maxY:70},0.5);
  assert.deepEqual(coords.size,{width:50,height:25});
  assert.deepEqual(coords.toModel({x:10,y:20}),{x:0,y:25});
  assert.deepEqual(coords.toSVG({x:10,y:20}),{x:0,y:0});
  assert.deepEqual(coords.toImage(0,25),{x:10,y:20});
  const candidate={points:[{x:10,y:20},{x:110,y:20},{x:110,y:70},{x:10,y:70}],holes:[[{x:20,y:30},{x:30,y:30},{x:20,y:40}]]};
  assert.equal(createSVG(candidate,0.5),'<svg xmlns="http://www.w3.org/2000/svg" width="50.000mm" height="25.000mm" viewBox="0 0 50.0000 25.0000"><path d="M 0.0000,0.0000 L 50.0000,0.0000 L 50.0000,25.0000 L 0.0000,25.0000 Z M 5.0000,5.0000 L 10.0000,5.0000 L 5.0000,10.0000 Z" fill="black" fill-rule="evenodd"/></svg>');
});

test('contour worker still accepts the original analysis message',async()=>{
  const oldSelf=globalThis.self,messages=[];
  globalThis.self={postMessage:message=>messages.push(message)};
  try{
    await import('../src/workers/contour.worker.js');
    assert.equal(messages[1].type,'ready');
    const width=10,height=10,pixels=new Uint8ClampedArray(width*height*4);
    for(let y=2;y<8;y++)for(let x=2;x<8;x++){
      const i=(y*width+x)*4;pixels[i]=pixels[i+1]=pixels[i+2]=130;pixels[i+3]=255;
    }
    self.onmessage({data:{type:'analyze',id:42,pixels:pixels.buffer,width,height,threshold:80,upper:180,minArea:1}});
    assert.equal(messages[2].type,'result');
    assert.equal(messages[2].id,42);
    assert.equal(messages[2].candidates.length,1);
  }finally{globalThis.self=oldSelf;}
});
