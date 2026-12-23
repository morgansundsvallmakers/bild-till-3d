import test from 'node:test';
import assert from 'node:assert/strict';
import { marchingSquares,marchingWindowRegions } from '../src/workers/marchingSquares.js';
import { buildCandidates } from '../src/workers/contourTopology.js';
import { normalizeWindows,nextWindow,MAX_WINDOWS } from '../src/utils/intensityWindows.js';
import { createGeometry,getSize } from '../src/utils/geometry.js';
import { cleanCandidate } from '../src/utils/contourCleanup.js';
import { pointInPolygon } from '../src/utils/polygon.js';

const w=64,h=48, band=(low,high)=>({low,high});
function image(fn,width=w,height=h){
  const pixels=new Uint8ClampedArray(width*height*4);
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4;
    pixels[i]=pixels[i+1]=pixels[i+2]=fn(x,y);pixels[i+3]=255;
  }
  return pixels;
}
const rect=(x,y,x0,y0,x1,y1)=>x>=x0&&x<x1&&y>=y0&&y<y1;
const candidates=(data,windows,minArea=1)=>marchingWindowRegions(data,w,h,windows).flatMap(loops=>buildCandidates(loops,minArea,true));
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);

test('overlapping or touching intensity windows merge, but real gaps remain',()=>{
  const input=[band(170,220),band(10,30),band(20,50),band(50,60),band(61,70),band(185,200)];
  assert.deepEqual(normalizeWindows(input),[band(10,60),band(61,70),band(170,220)]);
  assert.deepEqual(input[0],band(170,220));
  assert.throws(()=>normalizeWindows([band(60,40)]));
  assert.throws(()=>normalizeWindows([]));
  assert.throws(()=>normalizeWindows(Array.from({length:MAX_WINDOWS+1},()=>band(20,30))));
});

test('adding a window uses an uncovered range and respects intensity limits',()=>{
  const original=[band(80,180)];
  const next=nextWindow(original);
  assert.ok(next.low>=0&&next.high<80&&next.high>next.low);
  assert.ok(nextWindow([band(0,255)])===null);
  assert.ok(nextWindow([band(0,20),band(22,255)])===null);
  assert.equal(nextWindow(Array.from({length:MAX_WINDOWS},()=>band(0,10))),null);
});

test('one window and overlapping windows retain precisely the legacy contour coordinates',()=>{
  const data=image((x,y)=>rect(x,y,10,10,40,40)?130:x<30?0:255);
  const old=marchingSquares(data,w,h,80,180);
  assert.deepEqual(marchingWindowRegions(data,w,h,[band(80,180)]),[old]);
  assert.deepEqual(marchingWindowRegions(data,w,h,[band(80,130),band(100,180)]),[old]);
});

test('several windows identify differently shaded objects and preserve their positions',()=>{
  const data=image((x,y)=>rect(x,y,5,8,20,25)?60:rect(x,y,30,15,45,38)?180:rect(x,y,50,5,59,14)?115:0);
  const found=candidates(data,[band(40,80),band(160,200)]);
  assert.equal(found.length,2);
  close(Math.min(...found[0].points.map(p=>p.x)),4+40/60);
  close(Math.min(...found[1].points.map(p=>p.x)),29+160/180);
  const both=candidates(data,[band(40,80),band(105,125),band(160,200)]);
  assert.equal(both.length,3);
  const geo=createGeometry(found.map(cleanCandidate),2,5);
  geo.computeBoundingBox();
  close(geo.boundingBox.min.x,0);
  assert.ok(Math.abs(geo.boundingBox.max.x-getSize(found,2).width)<1e-5);
  geo.dispose();
});

test('adjacent objects in separate intensity bands have two subpixel boundaries, not one shared edge',()=>{
  const data=image((x,y)=>rect(x,y,10,10,25,35)?60:rect(x,y,25,10,45,35)?180:0);
  const [a,b]=candidates(data,[band(40,80),band(160,200)]);
  close(Math.max(...a.points.map(p=>p.x)),24+20/120);
  close(Math.min(...b.points.map(p=>p.x)),24+100/120);
  assert.ok(Math.max(...a.points.map(p=>p.x))<Math.min(...b.points.map(p=>p.x)));
});

test('unselected intensity islands stay holes, selected islands remain independent',()=>{
  const data=image((x,y)=>rect(x,y,24,20,30,27)?180:rect(x,y,18,14,38,34)?110:rect(x,y,8,5,48,43)?60:0);
  const [outer,island]=candidates(data,[band(40,80),band(160,200)]);
  assert.equal(outer.holes.length,1);assert.equal(island.holes.length,0);
  assert.ok(pointInPolygon(island.points[0],outer.holes[0]));
  const geo=createGeometry([outer,island].map(cleanCandidate),1,5);
  assert.ok(geo.attributes.position.count>0);
  geo.dispose();
});

test('a steep transition between excluded intensities does not create phantom bands',()=>{
  const data=image((x,y)=>rect(x,y,10,10,40,40)?255:0);
  assert.equal(candidates(data,[band(40,80),band(160,200)]).length,0);
});

test('single-pass multi-window tracing is identical to individual interval analyses, including saddle cells',()=>{
  let seed=624;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>24;};
  for(let n=0;n<12;n++){
    const data=image(()=>rand(),24,20);
    const windows=[band(20,65),band(90,140),band(180,240)];
    const combined=marchingWindowRegions(data,24,20,windows);
    for(let i=0;i<windows.length;i++)assert.deepEqual(combined[i],marchingSquares(data,24,20,windows[i].low,windows[i].high));
  }
});

test('worker returns uniquely identified candidates across windows in one result',async()=>{
  const prev=globalThis.self,messages=[];
  globalThis.self={postMessage:m=>messages.push(m)};
  try{
    await import('../src/workers/contour.worker.js');
    const data=image((x,y)=>rect(x,y,8,8,20,20)?60:rect(x,y,30,10,48,32)?180:0);
    self.onmessage({data:{type:'analyze',id:10,pixels:data.buffer,width:w,height:h,minArea:1,threshold:130,windows:[band(40,80),band(160,200)]}});
    const result=messages.at(-1);
    assert.equal(result.type,'result');assert.equal(result.id,10);
    assert.equal(result.candidates.length,2);
    assert.equal(new Set(result.candidates.map(c=>c.id)).size,2);
    assert.ok(result.candidates[0].area>result.candidates[1].area);
  }finally{globalThis.self=prev;}
});

test('distinct band contours do not cross in mixed saddle and edge configurations',()=>{
  let seed=123;
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed>>>24;};
  const cross=(a,b,c)=>(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
  for(let n=0;n<40;n++){
    const data=image((x,y)=>x===0||y===0||x===11||y===11?0:rand(),12,12);
    const groups=marchingWindowRegions(data,12,12,[band(20,80),band(90,140),band(170,230)]);
    const edges=groups.map(loops=>loops.flatMap(loop=>loop.map((p,i)=>[p,loop[(i+1)%loop.length]])));
    for(let i=0;i<edges.length;i++)for(let j=0;j<i;j++)
      for(const [a,b] of edges[i])for(const [c,d] of edges[j]){
        assert.ok(!(cross(a,b,c)*cross(a,b,d)<-1e-14&&cross(c,d,a)*cross(c,d,b)<-1e-14));
      }
  }
});
