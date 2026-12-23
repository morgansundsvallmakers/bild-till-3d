// The origin and physical scale are shared by all outputs. Passing the
// bounds explicitly lets several contours share a coordinate system later.
export function modelCoordinates(bb, scale) {
  return {
    size: { width:(bb.maxX-bb.minX)*scale, height:(bb.maxY-bb.minY)*scale },
    // The extrusion uses Y up; SVG follows the image with Y down.
    toModel: p => ({ x:(p.x-bb.minX)*scale, y:(bb.maxY-p.y)*scale }),
    toSVG: p => ({ x:(p.x-bb.minX)*scale, y:(p.y-bb.minY)*scale }),
    // Reverse the extrusion transform to sample the original full image.
    toImage: (x,y) => ({x:bb.minX+x/scale,y:bb.maxY-y/scale}),
  };
}
