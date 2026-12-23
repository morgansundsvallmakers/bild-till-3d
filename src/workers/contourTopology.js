import { pointInPolygon } from '../utils/polygon.js';

// Stitch edge segments into closed rings, then group exterior rings and holes.
function key(p) { return Math.round(p.x * 10000) + ':' + Math.round(p.y * 10000); }
// Keep the worker's original arithmetic order for deterministic candidate ranking.
function area(poly) {
  let s = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length];
    s += a.x * b.y - b.x * a.y;
  }
  return s / 2;
}
export function stitch(segments, windowMode = false) {
  const adjacency = new Map();
  const insideSide = new Map();
  const pointByKey = new Map();
  function add(a, b) {
    const ka = key(a), kb = key(b);
    pointByKey.set(ka, a); pointByKey.set(kb, b);
    if (!adjacency.has(ka)) adjacency.set(ka, []);
    if (!adjacency.has(kb)) adjacency.set(kb, []);
    adjacency.get(ka).push(kb); adjacency.get(kb).push(ka);
  }
  for (const [a,b,side] of segments) {
    if (windowMode && key(a) === key(b)) continue;
    add(a,b);
    if (windowMode && side) {
      insideSide.set(key(a)+'|'+key(b),side);
      insideSide.set(key(b)+'|'+key(a),-side);
    }
  }

  const used = new Set(), loops = [];
  const edgeKey = (a,b) => a < b ? a + '|' + b : b + '|' + a;
  for (const [start, neighbours] of adjacency) {
    for (const first of neighbours) {
      if (used.has(edgeKey(start, first))) continue;
      const loop = [pointByKey.get(start)];
      let prev = start, cur = first;
      used.add(edgeKey(prev, cur));
      let guard = 0, side = 0;
      while (guard++ < segments.length * 2) {
        if (windowMode && !side) side = insideSide.get(prev+'|'+cur)||0;
        loop.push(pointByKey.get(cur));
        if (cur === start) break;
        const nexts = adjacency.get(cur) || [];
        const next = nexts.find(n => n !== prev && !used.has(edgeKey(cur,n))) ??
                     nexts.find(n => n === start);
        if (!next) break;
        prev = cur; cur = next;
        used.add(edgeKey(prev, cur));
      }
      if (loop.length >= 4 && key(loop[0]) === key(loop[loop.length - 1])) {
        loop.pop();
        if (windowMode) loop.foreground = side !== 0 && Math.sign(area(loop)) === side;
        loops.push(loop);
      }
    }
  }
  return loops;
}

export function buildCandidates(loops, minArea, windowMode = false) {
  const items = loops.map((points,id) => ({
    id, points, area: Math.abs(area(points)), foreground: points.foreground
  })).filter(x => x.points.length >= 3 && x.area >= minArea)
    .sort((a,b)=>b.area-a.area);

  for (const item of items) {
    item.depth = items.filter(other => other.area > item.area && pointInPolygon(item.points[0], other.points)).length;
  }
  const outers = items.filter(x => windowMode ? x.foreground : x.depth % 2 === 0);
  for (const outer of outers) {
    const holes = items.filter(h => h.depth === outer.depth + 1 &&
      (!windowMode || !h.foreground) && h.area < outer.area && pointInPolygon(h.points[0], outer.points));
    outer.holes = holes.map(h => h.points);
  }
  return outers.map(({id,points,area,holes})=>({id,points,area,holes})).slice(0,30);
}
