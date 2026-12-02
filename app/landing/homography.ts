/** A point in pixels, `[x, y]`. */
export type Point = [number, number]

/** Four corners, clockwise from the top-left: top-left, top-right, bottom-right, bottom-left. */
export type Quad = [Point, Point, Point, Point]

/**
 * The CSS `matrix3d()` that maps a flat `width × height` box (origin top-left) onto the quad `quad`.
 *
 * This is the projective transform (homography) from the unit square to an arbitrary quadrilateral (Heckbert's
 * square-to-quad mapping), scaled by the box size. The hero uses it to lay each flat "screen film" onto the tilted
 * screen in the desk photo; the element needs `transform-origin: 0 0`.
 */
export function homography(width: number, height: number, quad: Quad): string {
  const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = quad
  const dx1 = x1 - x2
  const dx2 = x3 - x2
  const dx3 = x0 - x1 + x2 - x3
  const dy1 = y1 - y2
  const dy2 = y3 - y2
  const dy3 = y0 - y1 + y2 - y3
  const den = dx1 * dy2 - dx2 * dy1
  // Perspective terms (zero for a parallelogram).
  const g = (dx3 * dy2 - dx2 * dy3) / den
  const h = (dx1 * dy3 - dx3 * dy1) / den
  const a = x1 - x0 + g * x1
  const b = x3 - x0 + h * x3
  const d = y1 - y0 + g * y1
  const e = y3 - y0 + h * y3
  return `matrix3d(${a / width},${d / width},0,${g / width},${b / height},${e / height},0,${h / height},0,0,1,0,${x0},${y0},0,1)`
}
