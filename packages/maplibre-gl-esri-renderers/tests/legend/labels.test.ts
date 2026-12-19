import { describe, expect, it } from 'vitest';
import { breakRanges, combinationText, formatNumber, rangeText, rendererTitle, variableTitle } from '../../src/legend/labels';

describe('legend labels', () => {
  it('ranges as ArcGIS writes them; no minimum is "≤ max"', () => {
    expect(rangeText(0, 10.5)).toBe('0 – 10.5');
    expect(rangeText(null, 3)).toBe('≤ 3');
    expect(formatNumber(0.1 + 0.2)).toBe('0.3');
  });

  it('class break ranges: own minimum, else the previous maximum, else the renderer minimum', () => {
    const ranges = breakRanges({ type: 'classBreaks', minValue: 1, classBreakInfos: [{ classMaxValue: 5 }, { classMaxValue: 9 }, { classMinValue: 20, classMaxValue: 30 }] });
    expect(ranges).toEqual([
      { min: 1, max: 5 },
      { min: 5, max: 9 },
      { min: 20, max: 30 },
    ]);
    expect(breakRanges({ type: 'classBreaks', classBreakInfos: [{ classMaxValue: 5 }] })).toEqual([{ min: null, max: 5 }]);
  });

  it('value combinations joined by the delimiter', () => {
    expect(combinationText(['1', 2], '|')).toBe('1|2');
  });

  it('titles: legendOptions, then value expression titles, then the fields', () => {
    expect(rendererTitle({ type: 'uniqueValue', field1: 'A', field2: 'B' })).toBe('A, B');
    expect(rendererTitle({ type: 'uniqueValue', field1: 'A', legendOptions: { title: 'Zonas' } })).toBe('Zonas');
    expect(rendererTitle({ type: 'uniqueValue', valueExpression: '$feature.A', valueExpressionTitle: 'Tipo' })).toBe('Tipo');
    expect(rendererTitle({ type: 'classBreaks', field: 'POP', normalizationType: 'esriNormalizeByField', normalizationField: 'AREA' })).toBe('POP / AREA');
    expect(rendererTitle({ type: 'simple' })).toBeUndefined();
    expect(rendererTitle({ type: 'heatmap', field: 'W' })).toBe('W');
    expect(variableTitle({ type: 'colorInfo', field: 'X', legendOptions: { title: 'Equis' } })).toBe('Equis');
    expect(variableTitle({ type: 'sizeInfo', field: 'X' })).toBe('X');
  });
});
