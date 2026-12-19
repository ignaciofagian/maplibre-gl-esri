import { describe, expect, it } from 'vitest';
import { diffFeatures } from '../../src/source/diff';
import type { GeoJSONFeature } from '../../src';

const feature = (id?: number): GeoJSONFeature => ({ type: 'Feature', ...(id === undefined ? {} : { id }), geometry: { type: 'Point', coordinates: [0, 0] }, properties: {} });

describe('diffFeatures', () => {
  it('removes what left, adds what came and replaces finer copies', () => {
    const [a, b, c, finerB] = [feature(1), feature(2), feature(3), feature(2)];
    const diff = diffFeatures(new Map([[1, a], [2, b]]), new Map([[2, finerB], [3, c]]));
    expect(diff).toEqual({ remove: [1, 2], add: [finerB, c] });
  });

  it('is empty when nothing changed', () => {
    const a = feature(1);
    expect(diffFeatures(new Map([[1, a]]), new Map([[1, a]]))).toEqual({ remove: [], add: [] });
  });

  it('gives up on features without ids', () => {
    expect(diffFeatures(new Map(), new Map([['\u00000', feature()]]))).toBeNull();
  });
});
