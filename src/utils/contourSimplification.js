import { signedArea, pointInPolygon } from './polygon.js';
import { asCandidates } from './contourSelection.js';

// Keep the UI responsive on pathological inputs. If a safe result cannot be
// confirmed within this budget, retain the form-preserving contour.
const MAX_CHECKS = 2_000_000;
const cross = (a,b,c) => (b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x);
const same = (a,b) => a.x===b.x && a.y===b.y;

function tick(budget) {
  if (--budget.remaining < 0) throw new Error('Simplification budget exceeded');
}

function distanceSquared(p,a,b) {
  const dx=b.x-a.x,dy=b.y-a.y, len=dx*dx+dy*dy;
  const t=len?Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/len)):0;
  return (p.x-a.x-t*dx)**2+(p.y-a.y-t*dy)**2;
}

// Closed-ring Douglas–Peucker. Use original extrema as mandatory anchors,
// so width, height and the UV origin stay exactly the same for every ring.
function simplifyRing(points,tol,budget) {
  if (points.length <= 3) return points;
  const n=points.length;
  let minX=0,maxX=0,minY=0,maxY=0;
  let perimeter=0;
  for(let i=1;i<n;i++){
    if(points[i].x<points[minX].x)minX=i;
    if(points[i].x>points[maxX].x)maxX=i;
    if(points[i].y<points[minY].y)minY=i;
    if(points[i].y>points[maxY].y)maxY=i;
  }
  // Protect very small holes and narrow shapes, including rotated slots.
  for(let i=0;i<n;i++){
    const a=points[i],b=points[(i+1)%n];
    perimeter+=Math.hypot(b.x-a.x,b.y-a.y);
  }
  if(Math.min(points[maxX].x-points[minX].x,points[maxY].y-points[minY].y)<=4*tol ||
     2*Math.abs(signedArea(points))/perimeter<=2*tol)return points;
  const anchors=[...new Set([minX,maxX,minY,maxY])].sort((a,b)=>a-b);
  if(anchors.length<2)return points;
  const keep=new Uint8Array(n), stack=[];
  for(let i=0;i<anchors.length;i++){
    const a=anchors[i],b=i===anchors.length-1?anchors[0]+n:anchors[i+1];
    keep[a]=1;stack.push([a,b]);
  }
  const limit=tol*tol;
  while(stack.length){
    const [a,b]=stack.pop();
    let far=limit,index=-1;
    for(let i=a+1;i<b;i++){
      tick(budget);
      const d=distanceSquared(points[i%n],points[a%n],points[b%n]);
      if(d>far){far=d;index=i;}
    }
    if(index>=0){keep[index%n]=1;stack.push([a,index],[index,b]);}
  }
  const result=points.filter((_,i)=>keep[i]);
  if(result.length<3 || Math.sign(signedArea(result))!==Math.sign(signedArea(points)))return points;
  return result.length===n?points:result;
}

function onSegment(a,b,p) {
  return p.x>=Math.min(a.x,b.x)&&p.x<=Math.max(a.x,b.x)&&p.y>=Math.min(a.y,b.y)&&p.y<=Math.max(a.y,b.y);
}
function intersects(a,b,c,d) {
  const abC=cross(a,b,c),abD=cross(a,b,d),cdA=cross(c,d,a),cdB=cross(c,d,b);
  if(abC===0&&onSegment(a,b,c)||abD===0&&onSegment(a,b,d)||cdA===0&&onSegment(c,d,a)||cdB===0&&onSegment(c,d,b))return true;
  return (abC>0&&abD<0||abC<0&&abD>0)&&(cdA>0&&cdB<0||cdA<0&&cdB>0);
}

// A sweep over edge bounds checks every potentially touching pair, including
// outer/hole and hole/hole edges. Only neighboring edges of one ring may meet.
function validEdges(rings,budget) {
  const edges=[];
  for(let r=0;r<rings.length;r++){
    const ring=rings[r],n=ring.length;
    if(n<3||!Number.isFinite(signedArea(ring))||signedArea(ring)===0)return false;
    for(let i=0;i<n;i++){
      const a=ring[i],b=ring[(i+1)%n],c=ring[(i+2)%n];
      if(same(a,b)||!Number.isFinite(a.x)||!Number.isFinite(a.y))return false;
      // Adjacent overlapping/backtracking edges are invalid too.
      if(cross(a,b,c)===0&&(b.x-a.x)*(c.x-b.x)+(b.y-a.y)*(c.y-b.y)<0)return false;
      edges.push({a,b,r,i,n,minX:Math.min(a.x,b.x),maxX:Math.max(a.x,b.x),minY:Math.min(a.y,b.y),maxY:Math.max(a.y,b.y)});
    }
  }
  edges.sort((a,b)=>a.minX-b.minX);
  let active=[];
  for(const e of edges){
    const next=[];
    for(const f of active){
      tick(budget);
      if(f.maxX<e.minX)continue;
      next.push(f);
      if(f.maxY<e.minY||e.maxY<f.minY)continue;
      if(e.r===f.r&&(Math.abs(e.i-f.i)===1||Math.abs(e.i-f.i)===e.n-1))continue;
      if(intersects(e.a,e.b,f.a,f.b))return false;
    }
    next.push(e);active=next;
  }
  return true;
}

function validHoles(rings,budget) {
  for(let i=1;i<rings.length;i++){
    budget.remaining-=rings[0].length;
    if(budget.remaining<0)throw new Error('Simplification budget exceeded');
    if(!pointInPolygon(rings[i][0],rings[0]))return false;
    for(let j=1;j<i;j++){
      budget.remaining-=rings[i].length+rings[j].length;
      if(budget.remaining<0)throw new Error('Simplification budget exceeded');
      if(pointInPolygon(rings[i][0],rings[j])||pointInPolygon(rings[j][0],rings[i]))return false;
    }
  }
  return true;
}

export function simplifyCandidate(candidate,scale,toleranceMM) {
  const unchanged={candidate,limited:false,appliedMM:0};
  if(!candidate||!Number.isFinite(scale)||scale<=0||!Number.isFinite(toleranceMM)||toleranceMM<=0)return unchanged;
  const rings=[candidate.points,...(candidate.holes||[])];
  const budget={remaining:MAX_CHECKS};
  // If the requested tolerance is unsafe, try smaller tolerances first.
  try{
    for(const factor of [1,0.5,0.25,0.125]){
      const mm=toleranceMM*factor,tol=mm/scale;
      const result=rings.map(ring=>simplifyRing(ring,tol,budget));
      if(result.every((ring,i)=>ring===rings[i])){
        if(factor===1)return unchanged;
        continue;
      }
      if(validEdges(result,budget)&&validHoles(result,budget)){
        return {candidate:{...candidate,points:result[0],holes:result.slice(1)},limited:factor!==1,appliedMM:mm};
      }
    }
  }catch(error){
    if(error.message!=='Simplification budget exceeded')throw error;
  }
  return {...unchanged,limited:true};
}

// Validate all regions together. A region wholly inside a hole is allowed,
// but touching boundaries and overlapping filled material are not.
function validSelection(regions,budget) {
  if(!validEdges(regions.flat(),budget))return false;
  for(const rings of regions)if(!validHoles(rings,budget))return false;
  function inMaterial(point,rings){
    const inside=ring=>{
      budget.remaining-=ring.length;
      if(budget.remaining<0)throw new Error('Simplification budget exceeded');
      return pointInPolygon(point,ring);
    };
    return inside(rings[0])&&!rings.slice(1).some(inside);
  }
  for(let i=0;i<regions.length;i++){
    for(let j=0;j<i;j++){
      tick(budget);
      if(inMaterial(regions[i][0][0],regions[j])||inMaterial(regions[j][0][0],regions[i]))return false;
    }
  }
  return true;
}

export function simplifySelection(selection,scale,toleranceMM) {
  const unchanged={candidate:selection,limited:false,appliedMM:0};
  const candidates=asCandidates(selection);
  if(!candidates.length||!Number.isFinite(scale)||scale<=0||!Number.isFinite(toleranceMM)||toleranceMM<=0)return unchanged;
  if(candidates.length===1){
    const result=simplifyCandidate(candidates[0],scale,toleranceMM);
    return {...result,candidate:[result.candidate]};
  }
  const rings=candidates.map(c=>[c.points,...(c.holes||[])]);
  const budget={remaining:MAX_CHECKS};
  try{
    for(const factor of [1,0.5,0.25,0.125]){
      const mm=toleranceMM*factor,tol=mm/scale;
      const result=rings.map(region=>region.map(ring=>simplifyRing(ring,tol,budget)));
      if(result.every((region,i)=>region.every((ring,j)=>ring===rings[i][j]))){
        if(factor===1)return unchanged;
        continue;
      }
      if(validSelection(result,budget)){
        return {candidate:candidates.map((c,i)=>({...c,points:result[i][0],holes:result[i].slice(1)})),limited:factor!==1,appliedMM:mm};
      }
    }
  }catch(error){
    if(error.message!=='Simplification budget exceeded')throw error;
  }
  return {...unchanged,limited:true};
}
