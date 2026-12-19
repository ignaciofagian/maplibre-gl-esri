import { describe, expect, it } from 'vitest';
import { isSettling } from '../../src/source/motion';

const view = (x: number, zoom: number, width = 1000) => ({ zoom, extent: { xmin: x, ymin: 0, xmax: x + width, ymax: width / 2 } });

describe('isSettling', () => {
  it('holds when the zoom and the center barely change', () => {
    expect(isSettling(view(0, 8.5), view(10, 8.54))).toBe(true);
    expect(isSettling(view(0, 8), view(0, 8))).toBe(true);
  });

  it('fails while the zoom still changes', () => {
    expect(isSettling(view(0, 7.9), view(0, 8))).toBe(false);
    expect(isSettling(view(0, 8), view(0, 7.9))).toBe(false);
  });

  it('fails while zooming in just short of a whole zoom, the next tier', () => {
    expect(isSettling(view(0, 13.94), view(0, 13.96))).toBe(false);
    expect(isSettling(view(0, 13.98), view(0, 13.96))).toBe(true);
    expect(isSettling(view(0, 13.99), view(0, 14))).toBe(true);
  });

  it('fails while the center still moves, relative to the view', () => {
    expect(isSettling(view(0, 8), view(30, 8))).toBe(false);
    expect(isSettling(view(0, 8, 10_000), view(30, 8, 10_000))).toBe(true);
  });
});
