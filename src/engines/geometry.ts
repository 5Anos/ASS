import type { Point2D, RectMm } from '../types/garment';

const EPSILON = 1e-6;

/**
 * Signed area of a 2D polygon using the shoelace formula (mm^2).
 */
export function signedPolygonArea(poly: Point2D[]): number {
  if (poly.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum / 2;
}

/**
 * Absolute area of a 2D polygon in mm^2.
 */
export function polygonArea(poly: Point2D[]): number {
  return Math.abs(signedPolygonArea(poly));
}

/**
 * Axis-aligned bounding box of a polygon in mm.
 */
export function polygonBoundingBox(poly: Point2D[]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
  width: number;
  height: number;
} {
  if (poly.length === 0) {
    return { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of poly) {
    if (p.x < minX) minX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.x > maxX) maxX = p.x;
    if (p.y > maxY) maxY = p.y;
  }
  return {
    minX,
    minY,
    maxX,
    maxY,
    width: maxX - minX,
    height: maxY - minY,
  };
}

/**
 * Normalize a polygon so its bounding box starts at (0, 0).
 */
export function normalizePolygonOrigin(poly: Point2D[]): Point2D[] {
  const box = polygonBoundingBox(poly);
  return poly.map((p) => ({
    x: roundMm(p.x - box.minX),
    y: roundMm(p.y - box.minY),
  }));
}

export function roundMm(val: number): number {
  return Math.round(val * 100) / 100;
}

export function translatePolygon(poly: Point2D[], dx: number, dy: number): Point2D[] {
  return poly.map((p) => ({ x: roundMm(p.x + dx), y: roundMm(p.y + dy) }));
}

export function rotatePolygon(poly: Point2D[], angleDeg: number): Point2D[] {
  const rad = (angleDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const rotated = poly.map((p) => ({
    x: p.x * cos - p.y * sin,
    y: p.x * sin + p.y * cos,
  }));
  return normalizePolygonOrigin(rotated);
}

export function mirrorPolygonX(poly: Point2D[]): Point2D[] {
  const box = polygonBoundingBox(poly);
  return poly
    .map((p) => ({
      x: roundMm(box.maxX - (p.x - box.minX)),
      y: p.y,
    }))
    .reverse();
}

export function distanceMm(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function polylineLengthMm(points: Point2D[]): number {
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    total += distanceMm(points[i], points[i + 1]);
  }
  return roundMm(total);
}

export function rectToPolygon(x: number, y: number, width: number, height: number): Point2D[] {
  return [
    { x: roundMm(x), y: roundMm(y) },
    { x: roundMm(x + width), y: roundMm(y) },
    { x: roundMm(x + width), y: roundMm(y + height) },
    { x: roundMm(x), y: roundMm(y + height) },
  ];
}

/**
 * Ray-casting point-in-polygon check (inclusive of boundary within EPSILON).
 */
export function pointInPolygon(point: Point2D, poly: Point2D[]): boolean {
  if (poly.length < 3) return false;
  // Boundary check first
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    if (pointOnSegment(point, a, b)) return true;
  }
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x;
    const yi = poly[i].y;
    const xj = poly[j].x;
    const yj = poly[j].y;

    const intersect =
      yi > point.y !== yj > point.y &&
      point.x < ((xj - xi) * (point.y - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function pointOnSegment(p: Point2D, a: Point2D, b: Point2D): boolean {
  const cross = (p.y - a.y) * (b.x - a.x) - (p.x - a.x) * (b.y - a.y);
  if (Math.abs(cross) > 0.25) return false;
  const dot = (p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y);
  if (dot < -EPSILON) return false;
  const lenSq = (b.x - a.x) ** 2 + (b.y - a.y) ** 2;
  return dot <= lenSq + EPSILON;
}

function orientation(a: Point2D, b: Point2D, c: Point2D): number {
  const val = (b.y - a.y) * (c.x - b.x) - (b.x - a.x) * (c.y - b.y);
  if (Math.abs(val) < EPSILON) return 0;
  return val > 0 ? 1 : 2;
}

/**
 * Strict proper segment intersection (excludes shared endpoints or collinear touches).
 */
export function segmentsStrictlyIntersect(a1: Point2D, a2: Point2D, b1: Point2D, b2: Point2D): boolean {
  const o1 = orientation(a1, a2, b1);
  const o2 = orientation(a1, a2, b2);
  const o3 = orientation(b1, b2, a1);
  const o4 = orientation(b1, b2, a2);
  return o1 !== o2 && o3 !== o4 && o1 !== 0 && o2 !== 0 && o3 !== 0 && o4 !== 0;
}

/**
 * Checks whether two simple polygons overlap (strict interior overlap or crossing edges).
 */
export function polygonsOverlap(polyA: Point2D[], polyB: Point2D[], clearanceMm = 0): boolean {
  const boxA = polygonBoundingBox(polyA);
  const boxB = polygonBoundingBox(polyB);
  if (
    boxA.maxX + clearanceMm <= boxB.minX + EPSILON ||
    boxB.maxX + clearanceMm <= boxA.minX + EPSILON ||
    boxA.maxY + clearanceMm <= boxB.minY + EPSILON ||
    boxB.maxY + clearanceMm <= boxA.minY + EPSILON
  ) {
    return false;
  }

  const expandedA = clearanceMm > 0 ? offsetPolygonOutward(polyA, clearanceMm / 2) : polyA;
  const expandedB = clearanceMm > 0 ? offsetPolygonOutward(polyB, clearanceMm / 2) : polyB;

  // Edge crossing check
  for (let i = 0; i < expandedA.length; i++) {
    const a1 = expandedA[i];
    const a2 = expandedA[(i + 1) % expandedA.length];
    for (let j = 0; j < expandedB.length; j++) {
      const b1 = expandedB[j];
      const b2 = expandedB[(j + 1) % expandedB.length];
      if (segmentsStrictlyIntersect(a1, a2, b1, b2)) return true;
    }
  }

  // Interior sample check (centroid + midpoints)
  const centroidA = polygonCentroid(expandedA);
  if (pointInPolygon(centroidA, expandedB)) return true;
  const centroidB = polygonCentroid(expandedB);
  if (pointInPolygon(centroidB, expandedA)) return true;

  for (const p of expandedA) {
    if (pointInPolygonStrict(p, expandedB)) return true;
  }
  for (const p of expandedB) {
    if (pointInPolygonStrict(p, expandedA)) return true;
  }

  return false;
}

function pointInPolygonStrict(point: Point2D, poly: Point2D[]): boolean {
  for (let i = 0; i < poly.length; i++) {
    if (pointOnSegment(point, poly[i], poly[(i + 1) % poly.length])) {
      return false;
    }
  }
  return pointInPolygon(point, poly);
}

export function polygonCentroid(poly: Point2D[]): Point2D {
  if (poly.length === 0) return { x: 0, y: 0 };
  let cx = 0;
  let cy = 0;
  for (const p of poly) {
    cx += p.x;
    cy += p.y;
  }
  return { x: cx / poly.length, y: cy / poly.length };
}

/**
 * Checks if every vertex and edge midpoint of innerPoly lies inside outerPoly,
 * and no edges strictly cross.
 */
export function polygonContainedInPolygon(innerPoly: Point2D[], outerPoly: Point2D[]): boolean {
  const innerBox = polygonBoundingBox(innerPoly);
  const outerBox = polygonBoundingBox(outerPoly);
  if (
    innerBox.minX < outerBox.minX - 0.5 ||
    innerBox.minY < outerBox.minY - 0.5 ||
    innerBox.maxX > outerBox.maxX + 0.5 ||
    innerBox.maxY > outerBox.maxY + 0.5
  ) {
    return false;
  }

  for (let i = 0; i < innerPoly.length; i++) {
    const a = innerPoly[i];
    const b = innerPoly[(i + 1) % innerPoly.length];
    if (!pointInPolygon(a, outerPoly)) return false;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
    if (!pointInPolygon(mid, outerPoly)) return false;
    for (let j = 0; j < outerPoly.length; j++) {
      const o1 = outerPoly[j];
      const o2 = outerPoly[(j + 1) % outerPoly.length];
      if (segmentsStrictlyIntersect(a, b, o1, o2)) return false;
    }
  }
  return true;
}

/**
 * Checks if a polygon intersects a defect rectangle.
 */
export function polygonIntersectsDefect(poly: Point2D[], defect: RectMm, clearanceMm = 3): boolean {
  const defectPoly = rectToPolygon(
    defect.x - clearanceMm,
    defect.y - clearanceMm,
    defect.width + clearanceMm * 2,
    defect.height + clearanceMm * 2
  );
  return polygonsOverlap(poly, defectPoly, 0);
}

/**
 * Outward offset for seam allowance generation around a closed polygon (mm).
 * Ensures clockwise/counter-clockwise invariance and miter clamping.
 */
export function offsetPolygonOutward(poly: Point2D[], offsetMm: number): Point2D[] {
  if (poly.length < 3 || offsetMm === 0) return poly.map((p) => ({ ...p }));

  const signedArea = signedPolygonArea(poly);
  // In screen/CAD coordinates (Y downward), positive signed area is clockwise.
  // Outward normal for CW edge (dx, dy) is (dy, -dx); for CCW is (-dy, dx).
  const sign = signedArea >= 0 ? 1 : -1;

  const n = poly.length;
  const offsetEdges: { p1: Point2D; p2: Point2D }[] = [];

  for (let i = 0; i < n; i++) {
    const a = poly[i];
    const b = poly[(i + 1) % n];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = (sign * dy) / len;
    const ny = (-sign * dx) / len;
    offsetEdges.push({
      p1: { x: a.x + nx * offsetMm, y: a.y + ny * offsetMm },
      p2: { x: b.x + nx * offsetMm, y: b.y + ny * offsetMm },
    });
  }

  const result: Point2D[] = [];
  for (let i = 0; i < n; i++) {
    const prev = offsetEdges[(i - 1 + n) % n];
    const curr = offsetEdges[i];
    const inter = lineIntersection(prev.p1, prev.p2, curr.p1, curr.p2);
    if (inter) {
      // Miter clamp to prevent extreme spikes on acute darts/corners
      const orig = poly[i];
      const dist = distanceMm(orig, inter);
      if (dist > Math.abs(offsetMm) * 2.4) {
        const scale = (Math.abs(offsetMm) * 1.5) / dist;
        result.push({
          x: roundMm(orig.x + (inter.x - orig.x) * scale),
          y: roundMm(orig.y + (inter.y - orig.y) * scale),
        });
      } else {
        result.push({ x: roundMm(inter.x), y: roundMm(inter.y) });
      }
    } else {
      result.push({ x: roundMm(curr.p1.x), y: roundMm(curr.p1.y) });
    }
  }
  return result;
}

function lineIntersection(p1: Point2D, p2: Point2D, p3: Point2D, p4: Point2D): Point2D | null {
  const denom = (p1.x - p2.x) * (p3.y - p4.y) - (p1.y - p2.y) * (p3.x - p4.x);
  if (Math.abs(denom) < 1e-6) return null;
  const t = ((p1.x - p3.x) * (p3.y - p4.y) - (p1.y - p3.y) * (p3.x - p4.x)) / denom;
  return {
    x: p1.x + t * (p2.x - p1.x),
    y: p1.y + t * (p2.y - p1.y),
  };
}

/**
 * Computes closed polygon perimeter in mm.
 */
export function polygonPerimeterMm(poly: Point2D[]): number {
  if (poly.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < poly.length; i++) {
    total += distanceMm(poly[i], poly[(i + 1) % poly.length]);
  }
  return roundMm(total);
}

/**
 * Exact Cohen-Sutherland 2D line segment clipping against an axis-aligned rectangle.
 * Preserves true geometric angles across tiled PDF page boundaries at 1:1 mm scale.
 */
export function clipSegmentToRect(
  a: Point2D,
  b: Point2D,
  rect: { minX: number; minY: number; maxX: number; maxY: number }
): [Point2D, Point2D] | null {
  const INSIDE = 0;
  const LEFT = 1;
  const RIGHT = 2;
  const BOTTOM = 4;
  const TOP = 8;

  const outCode = (x: number, y: number): number => {
    let code = INSIDE;
    if (x < rect.minX) code |= LEFT;
    else if (x > rect.maxX) code |= RIGHT;
    if (y < rect.minY) code |= TOP;
    else if (y > rect.maxY) code |= BOTTOM;
    return code;
  };

  let x0 = a.x;
  let y0 = a.y;
  let x1 = b.x;
  let y1 = b.y;
  let code0 = outCode(x0, y0);
  let code1 = outCode(x1, y1);

  for (let iter = 0; iter < 16; iter++) {
    if ((code0 | code1) === 0) {
      return [
        { x: roundMm(x0), y: roundMm(y0) },
        { x: roundMm(x1), y: roundMm(y1) },
      ];
    }
    if ((code0 & code1) !== 0) {
      return null;
    }

    const codeOut = code0 !== 0 ? code0 : code1;
    let x = 0;
    let y = 0;

    if (codeOut & BOTTOM) {
      x = x0 + ((x1 - x0) * (rect.maxY - y0)) / (y1 - y0 || 1e-9);
      y = rect.maxY;
    } else if (codeOut & TOP) {
      x = x0 + ((x1 - x0) * (rect.minY - y0)) / (y1 - y0 || 1e-9);
      y = rect.minY;
    } else if (codeOut & RIGHT) {
      y = y0 + ((y1 - y0) * (rect.maxX - x0)) / (x1 - x0 || 1e-9);
      x = rect.maxX;
    } else if (codeOut & LEFT) {
      y = y0 + ((y1 - y0) * (rect.minX - x0)) / (x1 - x0 || 1e-9);
      x = rect.minX;
    }

    if (codeOut === code0) {
      x0 = x;
      y0 = y;
      code0 = outCode(x0, y0);
    } else {
      x1 = x;
      y1 = y;
      code1 = outCode(x1, y1);
    }
  }
  return null;
}

