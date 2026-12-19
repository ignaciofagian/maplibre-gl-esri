import { describe, expect, it } from 'vitest';
import { css, fromCimColor, fromEsriColor } from '../../src/core/color';

describe('colors', () => {
  it('Esri colors carry alpha 0–255', () => {
    expect(fromEsriColor([255, 0, 0, 51])).toEqual([255, 0, 0, 0.2]);
    expect(fromEsriColor([1, 2, 3])).toEqual([1, 2, 3, 1]);
    expect(fromEsriColor(null)).toBeNull();
  });

  it('CIM colors: arrays like Esri ones, objects with alpha 0–100', () => {
    expect(fromCimColor([10, 20, 30, 255])).toEqual([10, 20, 30, 1]);
    expect(fromCimColor({ type: 'CIMRGBColor', values: [10, 20, 30, 50] })).toEqual([10, 20, 30, 0.5]);
    expect(fromCimColor({ type: 'CIMHSVColor', values: [120, 100, 100, 100] })).toEqual([0, 255, 0, 1]);
    expect(fromCimColor({ type: 'CIMCMYKColor', values: [0, 100, 100, 0, 100] })).toEqual([255, 0, 0, 1]);
    expect(fromCimColor({ type: 'CIMGrayColor', values: [128, 100] })).toEqual([128, 128, 128, 1]);
    expect(fromCimColor({ type: 'CIMLABColor', values: [50, 0, 0, 100] })).toBeNull();
  });

  it('css keeps three decimals of alpha', () => {
    expect(css([1, 2, 3, 1 / 3])).toBe('rgba(1, 2, 3, 0.333)');
  });
});
