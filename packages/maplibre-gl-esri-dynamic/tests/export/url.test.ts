import { afterEach, describe, expect, it, vi } from 'vitest';
import { imageUrl, resolvePixelRatio, tileUrl } from '../../src/export/url';
import { query } from '../helpers';

const SERVICE = 'https://example.com/arcgis/rest/services/USA/MapServer';

afterEach(() => vi.unstubAllGlobals());

describe('tileUrl', () => {
  it('starts with MapLibre’s bbox placeholder, unencoded', () => {
    expect(tileUrl(`${SERVICE}/`, { pixelRatio: 1 }, 256)).toBe(
      `${SERVICE}/export?bbox={bbox-epsg-3857}&bboxSR=3857&imageSR=3857&size=256%2C256&dpi=96&format=png32&transparent=true&f=image`,
    );
  });

  it('on HiDPI screens asks for more pixels and dpi in step, so symbols keep their size', () => {
    expect(query(tileUrl(SERVICE, { pixelRatio: 2 }, 256))).toMatchObject({ size: '512,512', dpi: '192' });
    expect(query(tileUrl(SERVICE, { pixelRatio: 1.5 }, 512))).toMatchObject({ size: '768,768', dpi: '144' });
    expect(query(tileUrl(SERVICE, { pixelRatio: 2, dpi: 120 }, 256))).toMatchObject({ size: '512,512', dpi: '240' });
  });

  it('draws the layers asked for, and none for an empty list', () => {
    expect(query(tileUrl(SERVICE, { layers: [1, 2] }, 256)).layers).toBe('show:1,2');
    expect(query(tileUrl(SERVICE, { layers: [] }, 256)).layers).toBe('show:-1');
    expect(query(tileUrl(SERVICE, {}, 256))).not.toHaveProperty('layers');
  });

  it('passes format, transparency, layerDefs, time, token and extra params', () => {
    const url = tileUrl(SERVICE, { format: 'jpg', transparent: false, layerDefs: { 2: "STATE_NAME LIKE 'A%'" }, time: [1, 2], token: 't0k', params: { mapRangeValues: 'x' } }, 256);
    expect(query(url)).toMatchObject({ format: 'jpg', transparent: 'false', layerDefs: '{"2":"STATE_NAME LIKE \'A%\'"}', time: '1,2', token: 't0k', mapRangeValues: 'x' });
  });
});

describe('imageUrl', () => {
  it('asks for the view’s bbox at its size and pixel ratio', () => {
    const url = imageUrl(SERVICE, { layers: [3] }, { bbox: [-10, -20, 30, 40], width: 800, height: 600, pixelRatio: 2, coordinates: [[0, 0], [0, 0], [0, 0], [0, 0]] });
    expect(url.startsWith(`${SERVICE}/export?bbox=-10,-20,30,40&`)).toBe(true);
    expect(query(url)).toMatchObject({ size: '1600,1200', dpi: '192', layers: 'show:3', f: 'image' });
  });
});

describe('resolvePixelRatio', () => {
  it('the screen’s ratio unless given, and 1 without a screen', () => {
    expect(resolvePixelRatio(undefined)).toBe(1);
    vi.stubGlobal('devicePixelRatio', 3);
    expect(resolvePixelRatio(undefined)).toBe(3);
    expect(resolvePixelRatio(1)).toBe(1);
  });
});
