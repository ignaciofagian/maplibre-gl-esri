import { describe, expect, it } from 'vitest';
import { hatchImage, snapAngle } from '../../src/images/hatch';
import { rows } from './pixels';

const BLACK = [0, 0, 0, 1] as const;

describe('hatch tiles', () => {
  it('horizontal lines across a tile one separation tall (at pixel ratio 2)', () => {
    const tile = rows(hatchImage('h', { angles: [0], separation: 4, width: 2, color: BLACK }));
    expect(tile).toHaveLength(8);
    expect(tile.filter((row) => row === '########')).toHaveLength(4);
    expect(tile[0]).toBe('........');
  });

  it('45° rises to the right and 135° falls, both repeating across the tile', () => {
    const rising = rows(hatchImage('r', { angles: [45], separation: 4, width: 1, color: BLACK }));
    const falling = rows(hatchImage('f', { angles: [135], separation: 4, width: 1, color: BLACK }));
    const last = rising.length - 1;
    expect(rising[last - 2]![2]).not.toBe('.');
    expect(rising[2]![2]).toBe('.');
    expect(falling[2]![2]).not.toBe('.');
    expect(falling[last - 2]![2]).toBe('.');
    // Corners meet the neighbouring tiles' lines.
    expect(rising[0]![0]).not.toBe('.');
    expect(rising[last]![last]).not.toBe('.');
  });

  it('angles snap to multiples of 45 in [0, 180)', () => {
    expect([0, 44, -45, 180, 100, 135].map(snapAngle)).toEqual([0, 45, 135, 0, 90, 135]);
  });
});
