/** Squared distance from a point to a segment. */
const segmentDistance2 = (px: number, py: number, ax: number, ay: number, bx: number, by: number): number => {
  let dx = bx - ax;
  let dy = by - ay;
  const length2 = dx * dx + dy * dy;
  if (length2 > 0) {
    const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length2));
    ax += t * dx;
    ay += t * dy;
  }
  dx = px - ax;
  dy = py - ay;
  return dx * dx + dy * dy;
};

/**
 * Douglas–Peucker over a part of interleaved coordinates (`stride` numbers a
 * vertex, x and y first): the indexes of the vertices to keep, ends included.
 * A part that would keep fewer than `minimum` vertices (4 closes a ring) is
 * kept whole: small shapes stay visible, as the server keeps them.
 */
export const simplifyPart = (coords: ArrayLike<number>, start: number, count: number, stride: number, tolerance: number, minimum = 2): number[] => {
  const all = () => Array.from({ length: count }, (_, i) => i);
  if (count <= 2 || tolerance <= 0) return all();
  const keep = new Uint8Array(count);
  keep[0] = 1;
  keep[count - 1] = 1;
  const tolerance2 = tolerance * tolerance;
  const stack = [0, count - 1];
  while (stack.length > 0) {
    const last = stack.pop()!;
    const first = stack.pop()!;
    const ax = coords[start + first * stride]!;
    const ay = coords[start + first * stride + 1]!;
    const bx = coords[start + last * stride]!;
    const by = coords[start + last * stride + 1]!;
    let farthest = -1;
    let max = tolerance2;
    for (let i = first + 1; i < last; i++) {
      const d = segmentDistance2(coords[start + i * stride]!, coords[start + i * stride + 1]!, ax, ay, bx, by);
      if (d > max) {
        max = d;
        farthest = i;
      }
    }
    if (farthest < 0) continue;
    keep[farthest] = 1;
    stack.push(first, farthest, farthest, last);
  }
  const kept: number[] = [];
  keep.forEach((flag, i) => flag && kept.push(i));
  return kept.length < minimum ? all() : kept;
};
