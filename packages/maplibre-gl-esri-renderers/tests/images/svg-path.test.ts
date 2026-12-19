import { describe, expect, it } from 'vitest';
import { parseSvgPath } from '../../src/images/svg-path';

describe('parseSvgPath', () => {
  it('lines, relative moves and close', () => {
    expect(parseSvgPath('M0 0 L10 0 l0 10 H0 Z')).toEqual([[[0, 0], [10, 0], [10, 10], [0, 10], [0, 0]]]);
    expect(parseSvgPath('m1,1 2,0 0,2')).toEqual([[[1, 1], [3, 1], [3, 3]]]);
  });

  it('flattens curves, ending on their end point', () => {
    const [line] = parseSvgPath('M0 0 C0 10 10 10 10 0')!;
    expect(line!.length).toBeGreaterThan(5);
    expect(line!.at(-1)).toEqual([10, 0]);
  });

  it('null for arcs and garbage', () => {
    expect(parseSvgPath('M0 0 A5 5 0 0 1 10 0')).toBeNull();
    expect(parseSvgPath('hello')).toBeNull();
  });
});
