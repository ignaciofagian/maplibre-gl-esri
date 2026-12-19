import type { Rgba } from '../core/color';
import type { StyleImage } from './style-image';

export type Point = readonly [number, number];

/** Something to paint, in pixels with y down: closed rings, open paths, or both. */
export interface Shape {
  rings?: Point[][];
  paths?: Point[][];
  fill?: Rgba;
  stroke?: { color: Rgba; width: number };
}

const SAMPLES = 4;
const OFFSETS = Array.from({ length: SAMPLES }, (_, i) => (i + 0.5) / SAMPLES);

const insideRings = (rings: Point[][], x: number, y: number): boolean => {
  let inside = false;
  for (const ring of rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i]!;
      const [xj, yj] = ring[j]!;
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
    }
  }
  return inside;
};

const distanceSquared = (x: number, y: number, [ax, ay]: Point, [bx, by]: Point): number => {
  const dx = bx - ax;
  const dy = by - ay;
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / length));
  const px = ax + t * dx - x;
  const py = ay + t * dy - y;
  return px * px + py * py;
};

const nearLines = (lines: Point[][], halfWidth: number, x: number, y: number): boolean => {
  const limit = halfWidth * halfWidth;
  return lines.some((line) => line.some((point, i) => i > 0 && distanceSquared(x, y, line[i - 1]!, point) <= limit));
};

/** RGBA pixels with anti-aliased vector painting, no DOM needed. */
export class Raster {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;

  constructor(width: number, height: number) {
    this.width = Math.max(1, Math.ceil(width));
    this.height = Math.max(1, Math.ceil(height));
    this.data = new Uint8Array(this.width * this.height * 4);
  }

  draw(shape: Shape): this {
    if (shape.fill && shape.rings?.length) {
      const rings = shape.rings;
      this.#paint(shape.fill, (x, y) => insideRings(rings, x, y));
    }
    if (shape.stroke && shape.stroke.width > 0) {
      const lines = [...(shape.paths ?? []), ...(shape.rings ?? []).map((ring) => [...ring, ring[0]!])];
      const half = shape.stroke.width / 2;
      this.#paint(shape.stroke.color, (x, y) => nearLines(lines, half, x, y));
    }
    return this;
  }

  toImage(id: string, pixelRatio: number): StyleImage {
    return { id, kind: 'pixels', width: this.width, height: this.height, data: this.data, pixelRatio };
  }

  #paint([r, g, b, a]: Rgba, covers: (x: number, y: number) => boolean): void {
    for (let py = 0; py < this.height; py++) {
      for (let px = 0; px < this.width; px++) {
        let hits = 0;
        for (const oy of OFFSETS) for (const ox of OFFSETS) if (covers(px + ox, py + oy)) hits++;
        if (hits > 0) this.#blend(px, py, [r, g, b, (a * hits) / (SAMPLES * SAMPLES)]);
      }
    }
  }

  #blend(x: number, y: number, [r, g, b, a]: Rgba): void {
    const i = (y * this.width + x) * 4;
    const below = this.data[i + 3]! / 255;
    const alpha = a + below * (1 - a);
    if (alpha === 0) return;
    const mix = (top: number, under: number) => Math.round((top * a + under * below * (1 - a)) / alpha);
    this.data[i] = mix(r, this.data[i]!);
    this.data[i + 1] = mix(g, this.data[i + 1]!);
    this.data[i + 2] = mix(b, this.data[i + 2]!);
    this.data[i + 3] = Math.round(alpha * 255);
  }
}

export const translate = (shape: Shape, dx: number, dy: number, scale = 1): Shape => {
  const move = (points: Point[][] | undefined) => points?.map((line) => line.map(([x, y]) => [x * scale + dx, y * scale + dy] as const));
  return { ...shape, rings: move(shape.rings), paths: move(shape.paths), ...(shape.stroke ? { stroke: { ...shape.stroke, width: shape.stroke.width * scale } } : {}) };
};

/** The extent of shapes, strokes included. */
export const bounds = (shapes: Shape[]): { xmin: number; ymin: number; xmax: number; ymax: number } => {
  const box = { xmin: Infinity, ymin: Infinity, xmax: -Infinity, ymax: -Infinity };
  for (const shape of shapes) {
    const pad = (shape.stroke?.width ?? 0) / 2;
    for (const line of [...(shape.rings ?? []), ...(shape.paths ?? [])]) {
      for (const [x, y] of line) {
        box.xmin = Math.min(box.xmin, x - pad);
        box.ymin = Math.min(box.ymin, y - pad);
        box.xmax = Math.max(box.xmax, x + pad);
        box.ymax = Math.max(box.ymax, y + pad);
      }
    }
  }
  return Number.isFinite(box.xmin) ? box : { xmin: 0, ymin: 0, xmax: 0, ymax: 0 };
};
