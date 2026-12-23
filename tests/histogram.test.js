import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { grayscaleHistogram } from '../src/utils/histogram.js';

const c=vm.createContext({self:{postMessage(){}}});
vm.runInContext(fs.readFileSync(new URL('../src/workers/opencv.worker.js',import.meta.url),'utf8'),c);
const w=60,h=50;
function image(fn){
  const pixels=new Uint8ClampedArray(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const i=(y*w+x)*4;
    pixels[i]=pixels[i+1]=pixels[i+2]=fn(x,y);pixels[i+3]=255;
  }
  return pixels;
}
const rect=(x,y)=>x>10&&x<40&&y>10&&y<40;
const windowCandidates=(data,lo,hi)=>c.buildCandidates(c.marchingSquares(data,w,h,lo,hi),10,true);

test('histogram counts all pixels using the segmentation luminance weights',()=>{
  const data=new Uint8ClampedArray([0,0,0,255,255,255,255,255,255,0,0,255,0,255,0,255,0,0,255,255]);
  const bins=grayscaleHistogram(data);
  assert.equal(bins[0],1);assert.equal(bins[255],1);
  assert.equal(bins[54],1);assert.equal(bins[182],1);assert.equal(bins[18],1);
  assert.equal(bins.reduce((sum,n)=>sum+n,0),5);
});

test('ordinary threshold keeps original bright/dark contour behavior',()=>{
  const bright=image((x,y)=>rect(x,y)?200:20);
  const dark=image((x,y)=>rect(x,y)?20:200);
  const a=c.buildCandidates(c.marchingSquares(bright,w,h,130),10);
  const b=c.buildCandidates(c.marchingSquares(dark,w,h,130),10);
  assert.equal(a.length,1);assert.equal(b.length,1);
  assert.equal(a[0].holes.length,0);assert.equal(b[0].holes.length,0);
});

test('window selects medium gray with darker and lighter surroundings',()=>{
  const data=image((x,y)=>rect(x,y)?130:x<30?0:255);
  const found=windowCandidates(data,80,180);
  assert.equal(found.length,1);assert.equal(found[0].holes.length,0);
  assert.ok(found[0].area>800&&found[0].area<850);
});

test('window interpolates at its respective intensity boundary',()=>{
  const dark=image((x,y)=>rect(x,y)?130:0),bright=image((x,y)=>rect(x,y)?130:255);
  const minX=found=>Math.min(...found[0].points.map(p=>p.x));
  assert.ok(Math.abs(minX(windowCandidates(dark,80,180))-(10+80/130))<1e-8);
  assert.ok(Math.abs(minX(windowCandidates(bright,80,180))-(10+75/125))<1e-8);
});

test('window preserves holes and excludes outside-range islands in selected background',()=>{
  const withHole=image((x,y)=>x>20&&x<30&&y>20&&y<30?255:rect(x,y)?130:0);
  const found=windowCandidates(withHole,80,180);
  assert.equal(found.length,1);assert.equal(found[0].holes.length,1);
  const excluded=image((x,y)=>rect(x,y)?255:130);
  assert.equal(windowCandidates(excluded,80,180).length,0);
  assert.equal(windowCandidates(withHole,0,255).length,0);
  assert.equal(windowCandidates(image((x,y)=>rect(x,y)?20:200),0,50).length,1);
});
