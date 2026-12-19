import { describe, expect, it } from 'vitest';
import { legend, type LegendEntry, type LegendOptions, type RendererSymbol, type SimpleLineSymbol } from '../../src';
import { inferGeometry, resizeParts } from '../../src/legend/swatch';
import { symbolParts } from '../../src/symbols';
import { testContext } from '../helpers';

const entryOf = (symbol: RendererSymbol, options?: LegendOptions): LegendEntry => {
  const [entry] = legend({ renderer: { type: 'simple', symbol } }, options).items;
  if (entry?.kind !== 'entry') throw new Error('No entry');
  return entry;
};

const line: SimpleLineSymbol = { type: 'esriSLS', style: 'esriSLSSolid', color: [0, 0, 0, 255], width: 3 };

describe('swatch shapes', () => {
  it('the geometry comes from what the symbol draws, or from the layer', () => {
    const { context } = testContext();
    expect(inferGeometry(symbolParts({ type: 'esriSFS', color: [0, 0, 0, 255] }, context))).toBe('polygon');
    expect(inferGeometry(symbolParts(line, context))).toBe('line');
    expect(inferGeometry(symbolParts({ type: 'esriSMS', size: 4 }, context))).toBe('point');
    expect(entryOf(line).swatch.shapes[0]?.type).toBe('line');
    expect(entryOf(line, { geometry: 'polygon' }).swatch.shapes[0]).toMatchObject({ type: 'rect', x: 2, y: 2, width: 16, height: 16, stroke: { width: 4 } });
    const [entry] = legend({ geometryType: 'esriGeometryPolygon', drawingInfo: { renderer: { type: 'simple', symbol: line } } }).items;
    expect(entry).toMatchObject({ swatch: { shapes: [{ type: 'rect' }] } });
  });

  it('the box grows with the symbol up to maxSize, and the symbol is scaled down beyond it', () => {
    expect(entryOf({ type: 'esriSMS', size: 24 }).swatch).toMatchObject({ width: 32, height: 32, shapes: [{ cx: 16, cy: 16, r: 16 }] });
    expect(entryOf({ type: 'esriSMS', size: 60 }).swatch).toMatchObject({ width: 48, height: 48, shapes: [{ cx: 24, cy: 24, r: 24 }] });
    expect(entryOf({ type: 'esriSMS', size: 60 }, { maxSize: 30, size: 10 }).swatch.width).toBe(30);
    expect(entryOf({ type: 'esriSMS', size: 3 }, { size: 10 }).swatch.width).toBe(10);
  });

  it('offset strokes keep their offset, so double lines stay double', () => {
    const stroke = (offset: number) => ({ type: 'CIMSolidStroke', width: 1, color: [0, 0, 0, 255], effects: [{ type: 'CIMGeometricEffectOffset', offset }] });
    const entry = entryOf({ type: 'CIMSymbolReference', symbol: { type: 'CIMLineSymbol', symbolLayers: [stroke(3), stroke(-3)] } });
    expect(entry.swatch.shapes).toMatchObject([
      { type: 'line', y1: 14, y2: 14 },
      { type: 'line', y1: 6, y2: 6 },
    ]);
  });

  it('resizing sets marker and stroke sizes as size visual variables do; fills do not resize', () => {
    const { context } = testContext();
    expect(resizeParts(symbolParts({ type: 'esriSMS', size: 6 }, context), 30)?.[0]?.paint['circle-radius']).toBe(15);
    expect(resizeParts(symbolParts(line, context), 5)?.[0]?.paint['line-width']).toBe(5);
    expect(resizeParts(symbolParts({ type: 'esriSFS', color: [0, 0, 0, 255] }, context), 5)).toBeNull();
  });
});
