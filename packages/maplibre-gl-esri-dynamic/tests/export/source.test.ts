import { describe, expect, it } from 'vitest';
import type { RasterSourceSpecification } from 'maplibre-gl';
import { dynamicMapSource, type DynamicMapSource } from '../../src';
import { query } from '../helpers';

// Compile time: the source is a MapLibre raster source specification.
export const fits = (source: DynamicMapSource): RasterSourceSpecification => source;

describe('dynamicMapSource', () => {
  it('a raster source of 256-pixel export tiles by default', () => {
    const source = dynamicMapSource('https://host/MapServer', { pixelRatio: 1 });
    expect(source).toMatchObject({ type: 'raster', tileSize: 256 });
    expect(source.tiles).toHaveLength(1);
    expect(query(source.tiles[0]!)).toMatchObject({ bbox: '{bbox-epsg-3857}', size: '256,256' });
  });

  it('tiles of 512 CSS pixels, at the pixel ratio', () => {
    const source = dynamicMapSource('https://host/MapServer', { tileSize: 512, pixelRatio: 2 });
    expect(source.tileSize).toBe(512);
    expect(query(source.tiles[0]!)).toMatchObject({ size: '1024,1024', dpi: '192' });
  });
});
