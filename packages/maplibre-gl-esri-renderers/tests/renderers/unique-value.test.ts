import { describe, expect, it } from 'vitest';
import { drawingInfoToStyle } from '../../src';
import type { SimpleFillSymbol, UniqueValueRenderer } from '../../src/types/esri';
import { evaluate, filterOf, keeps, OPTIONS, paintOf, validate } from '../helpers';

const fill = (color: number[]): SimpleFillSymbol => ({ type: 'esriSFS', style: 'esriSFSSolid', color });

const style = (renderer: UniqueValueRenderer) => drawingInfoToStyle({ renderer }, OPTIONS);

/** The fill color a feature gets, or null when no layer draws it. */
const colorOf = (renderer: UniqueValueRenderer, properties: Record<string, string | number | null>) => {
  const [layer] = style(renderer).layers;
  return keeps(filterOf(layer), properties) ? evaluate(paintOf(layer)['fill-color'], properties) : null;
};

describe('unique value renderer', () => {
  const byType: UniqueValueRenderer = {
    type: 'uniqueValue',
    field1: 'TIPO',
    uniqueValueInfos: [
      { value: 'ruta', symbol: fill([255, 0, 0, 255]) },
      { value: 'camino', symbol: fill([0, 0, 255, 255]) },
      { value: 'senda', symbol: fill([0, 0, 255, 255]) },
    ],
  };

  it('each value gets its class; others nothing without a default symbol', () => {
    expect(validate(style(byType).layers)).toEqual([]);
    expect(colorOf(byType, { TIPO: 'ruta' })).toBe('rgba(255, 0, 0, 1)');
    expect(colorOf(byType, { TIPO: 'senda' })).toBe('rgba(0, 0, 255, 1)');
    expect(colorOf(byType, { TIPO: 'otro' })).toBeNull();
  });

  it('classes that look the same share a branch', () => {
    expect(JSON.stringify(paintOf(style(byType).layers[0])['fill-color'])).toContain('["camino","senda"]');
  });

  it('the default symbol draws the rest', () => {
    expect(colorOf({ ...byType, defaultSymbol: fill([9, 9, 9, 255]) }, { TIPO: 'otro' })).toBe('rgba(9, 9, 9, 1)');
  });

  it('several fields joined by the delimiter; numbers match their text', () => {
    const renderer: UniqueValueRenderer = { type: 'uniqueValue', field1: 'CAT', field2: 'SUB', fieldDelimiter: '|', uniqueValueInfos: [{ value: '1|a', symbol: fill([1, 1, 1, 255]) }] };
    expect(colorOf(renderer, { CAT: 1, SUB: 'a' })).toBe('rgba(1, 1, 1, 1)');
    expect(colorOf(renderer, { CAT: 1, SUB: 'b' })).toBeNull();
  });

  it('unique value groups, and Arcade value expressions', () => {
    const grouped: UniqueValueRenderer = { type: 'uniqueValue', field1: 'A', field2: 'B', uniqueValueGroups: [{ classes: [{ symbol: fill([5, 5, 5, 255]), values: [['x', '1'], ['y', '2']] }] }] };
    expect(colorOf(grouped, { A: 'y', B: 2 })).toBe('rgba(5, 5, 5, 1)');
    const arcade: UniqueValueRenderer = { type: 'uniqueValue', valueExpression: 'Upper($feature.tipo)', uniqueValueInfos: [{ value: 'RUTA', symbol: fill([7, 7, 7, 255]) }] };
    expect(colorOf(arcade, { tipo: 'ruta' })).toBe('rgba(7, 7, 7, 1)');
  });

  it('an Arcade expression it cannot read draws only the default symbol, with a warning', () => {
    const result = style({ ...byType, valueExpression: 'var x = 1', defaultSymbol: fill([9, 9, 9, 255]) });
    expect(paintOf(result.layers[0])['fill-color']).toBe('rgba(9, 9, 9, 1)');
    expect(result.warnings[0]).toMatch(/^Arcade expression not supported: var x = 1/);
  });
});
