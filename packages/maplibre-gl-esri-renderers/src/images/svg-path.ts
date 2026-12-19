import type { Point } from './raster';

const CURVE_STEPS = 12;

const cubic = (p0: Point, p1: Point, p2: Point, p3: Point): Point[] =>
  Array.from({ length: CURVE_STEPS }, (_, i) => {
    const t = (i + 1) / CURVE_STEPS;
    const u = 1 - t;
    return [u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0], u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1]];
  });

const quadratic = (p0: Point, p1: Point, p2: Point): Point[] =>
  cubic(p0, [p0[0] + (2 / 3) * (p1[0] - p0[0]), p0[1] + (2 / 3) * (p1[1] - p0[1])], [p2[0] + (2 / 3) * (p1[0] - p2[0]), p2[1] + (2 / 3) * (p1[1] - p2[1])], p2);

/** SVG path data (M, L, H, V, C, S, Q, T, Z, absolute or relative) as polylines; null with arcs or bad data. */
export const parseSvgPath = (d: string): Point[][] | null => {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/g) ?? [];
  const lines: Point[][] = [];
  let line: Point[] = [];
  let current: Point = [0, 0];
  let start: Point = [0, 0];
  let control: Point | null = null;
  let command = '';
  let i = 0;
  const next = () => Number(tokens[i++]);
  const point = (relative: boolean): Point => {
    const x = next();
    const y = next();
    return relative ? [current[0] + x, current[1] + y] : [x, y];
  };
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i]!)) command = tokens[i++]!;
    const relative = command === command.toLowerCase();
    switch (command.toUpperCase()) {
      case 'M':
        if (line.length > 1) lines.push(line);
        current = start = point(relative);
        line = [current];
        command = relative ? 'l' : 'L';
        break;
      case 'L':
        current = point(relative);
        line.push(current);
        break;
      case 'H':
        current = [relative ? current[0] + next() : next(), current[1]];
        line.push(current);
        break;
      case 'V':
        current = [current[0], relative ? current[1] + next() : next()];
        line.push(current);
        break;
      case 'C': {
        const c1 = point(relative);
        const c2 = point(relative);
        const end = point(relative);
        line.push(...cubic(current, c1, c2, end));
        control = c2;
        current = end;
        continue;
      }
      case 'S': {
        const c1: Point = control ? [2 * current[0] - control[0], 2 * current[1] - control[1]] : current;
        const c2 = point(relative);
        const end = point(relative);
        line.push(...cubic(current, c1, c2, end));
        control = c2;
        current = end;
        continue;
      }
      case 'Q': {
        const c = point(relative);
        const end = point(relative);
        line.push(...quadratic(current, c, end));
        control = c;
        current = end;
        continue;
      }
      case 'T': {
        const c: Point = control ? [2 * current[0] - control[0], 2 * current[1] - control[1]] : current;
        const end = point(relative);
        line.push(...quadratic(current, c, end));
        control = c;
        current = end;
        continue;
      }
      case 'Z':
        line.push(start);
        current = start;
        break;
      default:
        return null;
    }
    control = null;
  }
  if (line.length > 1) lines.push(line);
  return lines.length > 0 && lines.every((l) => l.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y))) ? lines : null;
};
