import test from 'node:test';
import assert from 'node:assert/strict';
import { simplifyCandidate } from '../src/utils/contourSimplification.js';
import { bounds, createGeometry, pointInPolygon, signedArea } from '../src/utils/geometry.js';
import { countTriangles } from '../src/utils/indexGeometry.js';

const p=(x,y)=>({x,y});
const distance=(q,a,b)=>{
  const dx=b.x-a.x,dy=b.y-a.y,l=dx*dx+dy*dy;
  const t=l?Math.max(0,Math.min(1,((q.x-a.x)*dx+(q.y-a.y)*dy)/l)):0;
  return Math.hypot(q.x-a.x-t*dx,q.y-a.y-t*dy);
};
const ringDistance=(q,ring)=>Math.min(...ring.map((a,i)=>distance(q,a,ring[(i+1)%ring.length])));

test('zero tolerance returns original unmodified candidate',()=>{
  const candidate={points:[p(0,0),p(10,0),p(10,10),p(0,10)],holes:[]};
  const result=simplifyCandidate(candidate,0.5,0);
  assert.equal(result.candidate,candidate);
  assert.equal(result.appliedMM,0);
});

test('noisy rectangle simplifies in calibrated mm, preserves all extrema and original',()=>{
  const points=[p(0,0),...Array.from({length:99},(_,i)=>p(i+1,0.4+0.25*Math.sin(i))),p(100,0),p(100,50),p(0,50)];
  const candidate={points,holes:[]},before=JSON.stringify(candidate),scale=0.25,tol=0.25;
  const result=simplifyCandidate(candidate,scale,tol);
  assert.equal(result.limited,false);
  assert.equal(result.appliedMM,tol);
  assert.equal(result.candidate.points.length,4);
  assert.deepEqual(bounds(result.candidate.points),bounds(points));
  assert.equal(JSON.stringify(candidate),before);
  for(const q of points) assert.ok(ringDistance(q,result.candidate.points)*scale<=tol+1e-10);
  // A larger physical scale must not smooth over the same pixel variations.
  const detailed=simplifyCandidate(candidate,2,tol);
  assert.ok(detailed.candidate.points.length>4);
  for(const q of points)assert.ok(ringDistance(q,detailed.candidate.points)*2<=tol+1e-10);
  const a=createGeometry(candidate,scale,5),b=createGeometry(result.candidate,scale,5);
  a.computeBoundingBox();b.computeBoundingBox();
  assert.ok(a.boundingBox.equals(b.boundingBox));
  assert.equal(countTriangles(b),12);
  assert.ok(countTriangles(a)>countTriangles(b));
  a.dispose();b.dispose();
});

test('small and narrow rotated holes remain entirely unchanged',()=>{
  const points=[p(0,0),p(10,0.1),p(20,0),p(20,20),p(0,20)];
  const small=[p(2,2),p(2.1,2),p(2.15,2.1),p(2,2.15)];
  const narrow=[p(5,5),p(7,7),p(10,10),p(9.9,10.1),p(4.9,5.1)];
  const candidate={points,holes:[small,narrow]},result=simplifyCandidate(candidate,1,0.25);
  assert.equal(result.candidate.points.length,4);
  assert.equal(result.candidate.holes.length,2);
  assert.equal(result.candidate.holes[0],small);
  assert.equal(result.candidate.holes[1],narrow);
});

test('larger holes can simplify but keep bounds, winding and containment',()=>{
  const hole=[p(4,4),p(8,4.1),p(12,4),p(12,12),p(4,12)].reverse();
  const candidate={points:[p(0,0),p(20,0),p(20,20),p(0,20)],holes:[hole]};
  const result=simplifyCandidate(candidate,1,0.25).candidate;
  assert.equal(result.holes[0].length,4);
  assert.deepEqual(bounds(result.holes[0]),bounds(hole));
  assert.equal(Math.sign(signedArea(result.holes[0])),Math.sign(signedArea(hole)));
  for(const q of result.holes[0])assert.ok(pointInPolygon(q,result.points));
});

test('approximation that would cut across a hole is rejected',()=>{
  const candidate={points:[p(0,0),p(10,0),p(8,2),p(9,5),p(8,8),p(10,10),p(0,10)],
    holes:[[p(8.55,4.9),p(8.65,4.9),p(8.65,5.1),p(8.55,5.1)]]};
  const result=simplifyCandidate(candidate,1,1);
  assert.equal(result.limited,true);
  assert.equal(result.appliedMM,0);
  assert.equal(result.candidate,candidate);
});
