import { describe, expect, it } from 'vitest';
import { drawingInfoToStyle } from '../../src';
import type { ClassBreaksRenderer, SimpleFillSymbol } from '../../src/types/esri';
import { evaluate, filterOf, keeps, OPTIONS, paintOf, validate } from '../helpers';

const fill = (color: number[]): SimpleFillSymbol => ({ type: 'esriSFS', style: 'esriSFSSolid', color });
const RED = 'rgba(255, 0, 0, 1)';
const BLUE = 'rgba(0, 0, 255, 1)';
const GRAY = 'rgba(200, 200, 200, 1)';

const renderer: ClassBreaksRenderer = {
  type: 'classBreaks',
  field: 'POB',
  minValue: 0,
  defaultSymbol: fill([200, 200, 200, 255]),
  classBreakInfos: [
    { classMaxValue: 100, symbol: fill([255, 0, 0, 255]) },
    { classMaxValue: 1000, symbol: fill([0, 0, 255, 255]) },
  ],
};

const colorOf = (r: ClassBreaksRenderer, properties: Record<string, number>) => {
  const [layer] = drawingInfoToStyle({ renderer: r }, OPTIONS).layers;
  return keeps(filterOf(layer), properties) ? evaluate(paintOf(layer)['fill-color'], properties) : null;
};

describe('class breaks renderer', () => {
  it('classes run up to their maximum, inclusive; outside, the default', () => {
    expect(validate(drawingInfoToStyle({ renderer }, OPTIONS).layers)).toEqual([]);
    expect([-1, 0, 100, 101, 1000, 1001].map((POB) => colorOf(renderer, { POB }))).toEqual([GRAY, RED, RED, BLUE, BLUE, GRAY]);
  });

  it('normalized by a field, by log or by percent of total', () => {
    expect(colorOf({ ...renderer, normalizationType: 'esriNormalizeByField', normalizationField: 'AREA' }, { POB: 5000, AREA: 10 })).toBe(BLUE);
    expect(colorOf({ ...renderer, normalizationType: 'esriNormalizeByLog' }, { POB: 1e3 })).toBe(RED);
    expect(colorOf({ ...renderer, normalizationType: 'esriNormalizeByPercentOfTotal', normalizationTotal: 1000 }, { POB: 500 })).toBe(RED);
  });

  it('a background fill under marker classes', () => {
    const withBackground = drawingInfoToStyle({ renderer: { ...renderer, backgroundFillSymbol: fill([1, 2, 3, 255]) } }, OPTIONS);
    expect(withBackground.layers[0]).toMatchObject({ id: 'layer-background-fill-0', paint: { 'fill-color': 'rgba(1, 2, 3, 1)' } });
  });
});
