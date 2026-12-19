import type { CIMCurve, CIMGeometry } from '../types/cim';
import type { Point } from './raster';

const ARC_STEP = Math.PI / 24;

const arcPoints = (from: Point, to: Point, center: Point, clockwise: boolean): Point[] => {
  const radius = Math.hypot(from[0] - center[0], from[1] - center[1]);
  const start = Math.atan2(from[1] - center[1], from[0] - center[0]);
  let sweep = Math.atan2(to[1] - center[1], to[0] - center[0]) - start;
  const closed = Math.abs(from[0] - to[0]) < 1e-9 && Math.abs(from[1] - to[1]) < 1e-9;
  if (closed) sweep = clockwise ? -2 * Math.PI : 2 * Math.PI;
  else if (clockwise && sweep > 0) sweep -= 2 * Math.PI;
  else if (!clockwise && sweep < 0) sweep += 2 * Math.PI;
  const steps = Math.max(2, Math.ceil(Math.abs(sweep) / ARC_STEP));
  return Array.from({ length: steps }, (_, i) => {
    const angle = start + (sweep * (i + 1)) / steps;
    return [center[0] + radius * Math.cos(angle), center[1] + radius * Math.sin(angle)];
  });
};

/** The center of the circle through three points, or null if they are aligned. */
const circleCenter = ([ax, ay]: Point, [bx, by]: Point, [cx, cy]: Point): Point | null => {
  const d = 2 * (ax * (by - cy) + bx * (cy - ay) + cx * (ay - by));
  if (Math.abs(d) < 1e-12) return null;
  const a2 = ax * ax + ay * ay;
  const b2 = bx * bx + by * by;
  const c2 = cx * cx + cy * cy;
  return [(a2 * (by - cy) + b2 * (cy - ay) + c2 * (ay - by)) / d, (a2 * (cx - bx) + b2 * (ax - cx) + c2 * (bx - ax)) / d];
};

const bezier = (p0: Point, p1: Point, p2: Point, p3: Point): Point[] =>
  Array.from({ length: 12 }, (_, i) => {
    const t = (i + 1) / 12;
    const u = 1 - t;
    return [u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0], u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1]];
  });

const toPoint = (value: unknown): Point => {
  const [x = 0, y = 0] = value as number[];
  return [x, y];
};

const segmentPoints = (from: Point, segment: number[] | CIMCurve): Point[] => {
  if (Array.isArray(segment)) return [toPoint(segment)];
  if ('a' in segment) {
    const [end, center, , clockwise] = segment.a;
    return arcPoints(from, toPoint(end), toPoint(center), clockwise === 1);
  }
  if ('b' in segment) {
    const [end, c1, c2] = segment.b;
    return bezier(from, toPoint(c1), toPoint(c2), toPoint(end));
  }
  const [end, interior] = segment.c;
  const to = toPoint(end);
  const through = toPoint(interior);
  const center = circleCenter(from, through, to);
  if (!center) return [to];
  const cross = (through[0] - from[0]) * (to[1] - from[1]) - (through[1] - from[1]) * (to[0] - from[0]);
  return arcPoints(from, to, center, cross < 0);
};

const flatten = (parts: Array<Array<number[] | CIMCurve>> | undefined): Point[][] =>
  (parts ?? []).map((part) => {
    const points: Point[] = [];
    for (const segment of part) points.push(...segmentPoints(points.at(-1) ?? [0, 0], segment));
    return points;
  });

/** Rings and paths of an Esri JSON geometry, curves flattened, y up. */
export const geometryLines = (geometry: CIMGeometry): { rings: Point[][]; paths: Point[][] } => ({
  rings: [...flatten(geometry.rings), ...flatten(geometry.curveRings)],
  paths: [...flatten(geometry.paths), ...flatten(geometry.curvePaths)],
});
