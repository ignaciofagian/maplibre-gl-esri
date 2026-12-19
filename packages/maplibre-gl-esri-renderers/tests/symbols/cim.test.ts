import { describe, expect, it } from 'vitest';
import { symbolParts } from '../../src/symbols';
import type { CIMSymbol, CIMSymbolLayer } from '../../src/types/cim';
import { testContext } from '../helpers';
import { rows } from '../images/pixels';

const convert = (symbol: CIMSymbol) => {
  const { context, warnings } = testContext();
  return { parts: symbolParts({ type: 'CIMSymbolReference', symbol }, context), images: context.images.images, warnings: [...warnings] };
};

const stroke = (color: number[], width = 1, extra: Partial<CIMSymbolLayer> = {}): CIMSymbolLayer => ({ type: 'CIMSolidStroke', enable: true, color, width, ...extra });
const fill = (color: number[], enable = true): CIMSymbolLayer => ({ type: 'CIMSolidFill', enable, color });

describe('CIM polygon symbols', () => {
  it('every enabled layer, bottom first; disabled ones are skipped', () => {
    const { parts } = convert({ type: 'CIMPolygonSymbol', symbolLayers: [stroke([255, 0, 0, 255], 0.75), { type: 'CIMHatchFill', enable: false }, fill([9, 9, 9, 255], false), fill([204, 63, 63, 255])] });
    expect(parts.map((part) => [part.kind, part.role])).toEqual([
      ['fill', 'fill'],
      ['line', 'outline'],
    ]);
    expect(parts[0]!.paint['fill-color']).toBe('rgba(204, 63, 63, 1)');
  });

  it('a hatch: its line color and width, separation in points, any multiple of 45°', () => {
    const { parts, images, warnings } = convert({
      type: 'CIMPolygonSymbol',
      symbolLayers: [{ type: 'CIMHatchFill', rotation: 30, separation: 6, lineSymbol: { type: 'CIMLineSymbol', symbolLayers: [stroke([0, 0, 0, 255])] } }],
    });
    expect(parts[0]!.kind).toBe('pattern');
    expect(images).toHaveLength(1);
    expect(warnings).toEqual(['Hatch rotation 30° drawn at the nearest 45°.']);
  });

  it('an outline offset goes outwards; a gradient draws its middle color', () => {
    const { parts, warnings } = convert({
      type: 'CIMPolygonSymbol',
      symbolLayers: [stroke([0, 0, 0, 255], 1, { effects: [{ type: 'CIMGeometricEffectOffset', offset: -1.5 }] }), { type: 'CIMGradientFill', colorRamp: { type: 'CIMPolarContinuousColorRamp', fromColor: [0, 100, 0, 255], toColor: [0, 200, 100, 255] } }],
    });
    expect(parts[0]!.paint['fill-color']).toBe('rgba(0, 150, 50, 1)');
    expect(parts[1]!.paint['line-offset']).toBe(-2);
    expect(warnings).toEqual(['Gradient fills are drawn in their middle color.']);
  });

  it('CIM 1.x fills and strokes with a solid pattern draw as solid fills and strokes', () => {
    const { parts, warnings } = convert({
      type: 'CIMPolygonSymbol',
      symbolLayers: [
        { type: 'CIMFilledStroke', enable: true, width: 0.75, pattern: { type: 'CIMSolidPattern', color: [156, 156, 156, 255] } },
        { type: 'CIMFill', enable: true, pattern: { type: 'CIMSolidPattern', color: [118, 196, 160, 255] } },
      ],
    });
    expect(parts.map((part) => [part.kind, part.role])).toEqual([
      ['fill', 'fill'],
      ['line', 'outline'],
    ]);
    expect(parts[0]!.paint['fill-color']).toBe('rgba(118, 196, 160, 1)');
    expect(parts[1]!.paint['line-color']).toBe('rgba(156, 156, 156, 1)');
    expect(warnings).toEqual([]);
  });

  it('markers inside a polygon become a repeating pattern', () => {
    const marker: CIMSymbolLayer = {
      type: 'CIMVectorMarker',
      size: 4,
      frame: { xmin: -2, ymin: -2, xmax: 2, ymax: 2 },
      markerGraphics: [{ geometry: { rings: [[[-2, -2], [2, -2], [2, 2], [-2, 2], [-2, -2]]] }, symbol: { type: 'CIMPolygonSymbol', symbolLayers: [fill([0, 0, 0, 255])] } }],
      markerPlacement: { type: 'CIMMarkerPlacementInsidePolygon', stepX: 12, stepY: 12 },
    };
    const { parts, images } = convert({ type: 'CIMPolygonSymbol', symbolLayers: [marker] });
    expect(parts[0]!.kind).toBe('pattern');
    expect(images[0]).toMatchObject({ width: 32, height: 32, pixelRatio: 2 });
  });
});

describe('CIM line symbols', () => {
  it('dashes go from points to line widths; offsets go to the left', () => {
    const { parts } = convert({ type: 'CIMLineSymbol', symbolLayers: [stroke([0, 0, 0, 255], 2, { capStyle: 'Butt', effects: [{ type: 'CIMGeometricEffectDashes', dashTemplate: [6, 3] }, { type: 'CIMGeometricEffectOffset', offset: 3 }] })] });
    expect(parts[0]).toMatchObject({ role: 'stroke', paint: { 'line-offset': -4 }, fixed: { layout: { 'line-cap': 'butt' }, paint: { 'line-dasharray': [3, 1.5] } } });
  });

  it('markers along a line repeat at their template spacing', () => {
    const arrow: CIMSymbolLayer = {
      type: 'CIMVectorMarker',
      size: 6,
      frame: { xmin: 0, ymin: 0, xmax: 6, ymax: 6 },
      markerGraphics: [{ geometry: { rings: [[[0, 0], [6, 3], [0, 6], [0, 0]]] }, symbol: { type: 'CIMPolygonSymbol', symbolLayers: [fill([0, 0, 0, 255])] } }],
      markerPlacement: { type: 'CIMMarkerPlacementAlongLineSameSize', placementTemplate: [30], angleToLine: true },
    };
    expect(convert({ type: 'CIMLineSymbol', symbolLayers: [arrow, stroke([0, 0, 0, 255])] }).parts.map((part) => part.fixed?.layout?.['symbol-placement'] ?? part.kind)).toEqual(['line', 'line']);
    expect(convert({ type: 'CIMLineSymbol', symbolLayers: [arrow] }).parts[0]!.fixed?.layout).toMatchObject({ 'symbol-spacing': 40, 'icon-rotation-alignment': 'map' });
  });
});

describe('CIM point symbols', () => {
  it('a vector marker is drawn around its anchor, size being the frame height', () => {
    const circle: CIMSymbolLayer = {
      type: 'CIMVectorMarker',
      size: 9,
      rotation: 90,
      frame: { xmin: -5, ymin: -5, xmax: 5, ymax: 5 },
      markerGraphics: [{ geometry: { curveRings: [[[0, 5], { a: [[0, 5], [0, 0], 0, 1] }]] }, symbol: { type: 'CIMPolygonSymbol', symbolLayers: [stroke([0, 0, 0, 255], 0.75), fill([255, 0, 0, 255])] } }],
    };
    const { parts, images } = convert({ type: 'CIMPointSymbol', symbolLayers: [circle] });
    expect(parts[0]).toMatchObject({ kind: 'icon', layout: { 'icon-rotate': -90 }, size: 12 });
    const tile = rows(images[0]!);
    expect(tile.length).toBe(tile[0]!.length);
    expect(tile[0]).toMatch(/^\.+/);
    expect(tile[Math.floor(tile.length / 2)]).toMatch(/#{15,}/);
  });

  it('a picture marker keeps its height; a character marker becomes a circle', () => {
    expect(convert({ type: 'CIMPointSymbol', symbolLayers: [{ type: 'CIMPictureMarker', url: 'data:image/png;base64,AAAA', size: 12 }] }).images).toEqual([
      { id: 'layer-image-0', kind: 'url', url: 'data:image/png;base64,AAAA', height: 16 },
    ]);
    const character = convert({ type: 'CIMPointSymbol', symbolLayers: [{ type: 'CIMCharacterMarker', characterIndex: 40, size: 8, symbol: { type: 'CIMPolygonSymbol', symbolLayers: [fill([0, 0, 255, 255])] } }] });
    expect(character.parts[0]!.kind).toBe('icon');
    expect(character.warnings).toEqual(['Character (font) markers are drawn as circles in their color.']);
  });

  it('unknown layers and symbols are reported, not thrown', () => {
    expect(convert({ type: 'CIMPointSymbol', symbolLayers: [{ type: 'CIMObjectMarker3D' }] }).warnings).toEqual(['CIM symbol layer CIMObjectMarker3D is not supported.']);
    expect(convert({ type: 'CIMMeshSymbol' }).warnings).toEqual(['CIM symbol CIMMeshSymbol is not supported.']);
  });
});
