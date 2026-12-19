import { describe, expect, it } from 'vitest';
import { mergeTiles } from '../../src/cache/merge';
import type { GeoJSONFeature } from '../../src';

const feature = (id: number | undefined, tier: number): GeoJSONFeature => ({ type: 'Feature', ...(id === undefined ? {} : { id }), geometry: { type: 'Point', coordinates: [tier, 0] }, properties: { tier } });
const tile = (tier: number, ids: (number | undefined)[]) => ({ tier, tile: { z: tier, x: 0, y: 0 }, features: ids.map((id) => feature(id, tier)) });

describe('mergeTiles', () => {
  it('shows each object id once, from the finest tier', () => {
    const merged = mergeTiles([tile(6, [1, 2, 3]), tile(8, [2, 3]), tile(7, [3, 4])]);
    expect([...merged.keys()].sort()).toEqual([1, 2, 3, 4]);
    expect(merged.get(1)!.properties.tier).toBe(6);
    expect(merged.get(2)!.properties.tier).toBe(8);
    expect(merged.get(3)!.properties.tier).toBe(8);
    expect(merged.get(4)!.properties.tier).toBe(7);
  });

  it('keeps the first copy within a tier, where tiles overlap', () => {
    const first = tile(8, [1]);
    expect(mergeTiles([first, tile(8, [1])]).get(1)).toBe(first.features[0]);
  });

  it('keeps every feature without an id', () => {
    expect(mergeTiles([tile(6, [undefined, undefined]), tile(6, [undefined])]).size).toBe(3);
  });
});
