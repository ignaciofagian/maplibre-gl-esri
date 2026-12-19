import { describe, expect, it } from 'vitest';
import { simplifyPart } from '../../src/geometry/simplify';

describe('simplifyPart', () => {
  it('drops vertices within the tolerance of the simplified line', () => {
    expect(simplifyPart([0, 0, 1, 0.1, 2, -0.1, 3, 0.05, 4, 0], 0, 5, 2, 0.5)).toEqual([0, 4]);
    expect(simplifyPart([0, 0, 1, 0.1, 5, 3, 9, 0.1, 10, 0], 0, 5, 2, 0.5)).toEqual([0, 2, 4]);
  });

  it('keeps everything without a tolerance or with two vertices', () => {
    expect(simplifyPart([0, 0, 1, 0, 2, 0], 0, 3, 2, 0)).toEqual([0, 1, 2]);
    expect(simplifyPart([0, 0, 9, 9], 0, 2, 2, 100)).toEqual([0, 1]);
  });

  it('reads from an offset with a stride (x, y and z)', () => {
    const coords = [99, 99, 99, 0, 0, 7, 5, 0.01, 7, 10, 0, 7];
    expect(simplifyPart(coords, 3, 3, 3, 1)).toEqual([0, 2]);
  });

  it('keeps a part whole rather than below the minimum', () => {
    // A closed ring 2 wide with a tolerance of 5: three vertices would be no ring.
    const ring = [0, 0, 2, 0, 1, 2, 0, 0];
    expect(simplifyPart(ring, 0, 4, 2, 5, 4)).toEqual([0, 1, 2, 3]);
  });
});
