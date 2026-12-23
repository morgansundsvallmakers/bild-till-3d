import { grayAt } from '../utils/grayscale.js';
import { createSegmentation } from './segmentation.js';
import { stitch } from './contourTopology.js';

function interp(a, b, va, vb, t) {
  const d = vb - va;
  const u = Math.abs(d) < 1e-9 ? 0.5 : Math.max(0, Math.min(1, (t - va) / d));
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
}
export function marchingSquares(data, width, height, threshold, upper = null) {
  const segments = [];
  const { windowMode, inside, edgeLevel } = createSegmentation(threshold, upper);
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const v0 = grayAt(data,width,x,y);
      const v1 = grayAt(data,width,x+1,y);
      const v2 = grayAt(data,width,x+1,y+1);
      const v3 = grayAt(data,width,x,y+1);
      const b0=inside(v0)?1:0,b1=inside(v1)?1:0,b2=inside(v2)?1:0,b3=inside(v3)?1:0;
      const code = b0 | (b1<<1) | (b2<<2) | (b3<<3);
      if (code===0 || code===15) continue;
      const p0={x,y}, p1={x:x+1,y}, p2={x:x+1,y:y+1}, p3={x,y:y+1};
      const e0=()=>interp(p0,p1,v0,v1,edgeLevel(v0,v1));
      const e1=()=>interp(p1,p2,v1,v2,edgeLevel(v1,v2));
      const e2=()=>interp(p3,p2,v3,v2,edgeLevel(v3,v2));
      const e3=()=>interp(p0,p3,v0,v3,edgeLevel(v0,v3));
      const pair=(a,b)=>{
        const pa=a(),pb=b();
        if(!windowMode){segments.push([pa,pb]);return;}
        // Determine which side is selected using a corner of either crossed edge.
        const ends = e => e===e0?[[p0,b0],[p1,b1]]:e===e1?[[p1,b1],[p2,b2]]:e===e2?[[p3,b3],[p2,b2]]:[[p0,b0],[p3,b3]];
        let side=0;
        for(const [p,selected] of [...ends(a),...ends(b)]){
          const cross=(pb.x-pa.x)*(p.y-pa.y)-(pb.y-pa.y)*(p.x-pa.x);
          if(Math.abs(cross)>1e-12){side=Math.sign(cross)*(selected?1:-1);break;}
        }
        segments.push([pa,pb,side]);
      };
      switch(code){
        case 1: pair(e3,e0); break;
        case 2: pair(e0,e1); break;
        case 3: pair(e3,e1); break;
        case 4: pair(e1,e2); break;
        case 5: {
          const center=(v0+v1+v2+v3)/4, c=inside(center);
          if (c) { pair(e0,e1); pair(e2,e3); } else { pair(e3,e0); pair(e1,e2); }
          break;
        }
        case 6: pair(e0,e2); break;
        case 7: pair(e3,e2); break;
        case 8: pair(e2,e3); break;
        case 9: pair(e2,e0); break;
        case 10: {
          const center=(v0+v1+v2+v3)/4, c=inside(center);
          if (c) { pair(e3,e0); pair(e1,e2); } else { pair(e0,e1); pair(e2,e3); }
          break;
        }
        case 11: pair(e2,e1); break;
        case 12: pair(e1,e3); break;
        case 13: pair(e1,e0); break;
        case 14: pair(e0,e3); break;
      }
    }
  }
  return stitch(segments,windowMode);
}
