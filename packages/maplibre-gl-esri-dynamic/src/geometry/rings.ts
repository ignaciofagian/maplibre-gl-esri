import type { Position } from '../types/geojson';

type Ring = Position[];

interface MeasuredRing {
  ring: Ring;
  /** Twice the signed area: positive when counterclockwise (y up). */
  area: number;
}

const samePosition = (a: Position, b: Position): boolean => a[0] === b[0] && a[1] === b[1];

const closeRing = (ring: Ring): Ring => {
  const first = ring[0];
  const last = ring.at(-1);
  return first && last && !samePosition(first, last) ? [...ring, first] : ring;
};

const doubleArea = (ring: Ring): number => {
  let sum = 0;
  for (let i = 1; i < ring.length; i++) {
    const [x0, y0] = ring[i - 1]!;
    const [x1, y1] = ring[i]!;
    sum += x0 * y1 - x1 * y0;
  }
  return sum;
};

/** Whether a point is inside a closed ring (even-odd), or undefined when it lies on the ring. */
const pointInRing = ([x, y]: Position, ring: Ring): boolean | undefined => {
  let inside = false;
  for (let i = 1; i < ring.length; i++) {
    const [x0, y0] = ring[i - 1]!;
    const [x1, y1] = ring[i]!;
    const onLine = (x1 - x0) * (y - y0) === (y1 - y0) * (x - x0);
    if (onLine && x >= Math.min(x0, x1) && x <= Math.max(x0, x1) && y >= Math.min(y0, y1) && y <= Math.max(y0, y1)) return undefined;
    if (y0 > y !== y1 > y && x < ((x1 - x0) * (y - y0)) / (y1 - y0) + x0) inside = !inside;
  }
  return inside;
};

/** Rings of a simple polygon only touch, so the first vertex off the outer ring decides. */
const ringInside = (inner: Ring, outer: Ring): boolean => {
  for (const position of inner) {
    const inside = pointInRing(position, outer);
    if (inside !== undefined) return inside;
  }
  return false;
};

const oriented = ({ ring, area }: MeasuredRing, counterclockwise: boolean): Ring => (area > 0 === counterclockwise ? ring : [...ring].reverse());

/**
 * Esri polygon rings as GeoJSON polygons. Clockwise rings are outer rings and
 * counterclockwise ones holes; each hole goes to the smallest outer ring that
 * contains it (so islands in lakes work), and a hole no ring contains becomes
 * an outer ring. Output follows RFC 7946: outer rings counterclockwise, holes clockwise.
 */
export const ringsToPolygons = (rings: readonly Ring[]): Ring[][] => {
  const measured = rings
    .map(closeRing)
    .filter((ring) => ring.length >= 4)
    .map((ring) => ({ ring, area: doubleArea(ring) }))
    .filter(({ area }) => area !== 0);
  const polygons = measured.filter(({ area }) => area < 0).map((outer) => ({ outer, holes: [] as MeasuredRing[] }));
  const holes = measured.filter(({ area }) => area > 0).sort((a, b) => b.area - a.area);
  for (const hole of holes) {
    const container = polygons
      .filter(({ outer }) => ringInside(hole.ring, outer.ring))
      .reduce<(typeof polygons)[number] | undefined>((smallest, polygon) => (!smallest || Math.abs(polygon.outer.area) < Math.abs(smallest.outer.area) ? polygon : smallest), undefined);
    if (container) container.holes.push(hole);
    else polygons.push({ outer: hole, holes: [] });
  }
  return polygons.map(({ outer, holes: inner }) => [oriented(outer, true), ...inner.map((hole) => oriented(hole, false))]);
};
