import { describe, expect, it } from 'vitest';
import { drawingInfoToStyle, scaleToZoom } from '../../src';
import type { SimpleRenderer, VisualVariable } from '../../src/types/esri';
import { evaluate, layoutOf, OPTIONS, paintOf, validate } from '../helpers';

const circle: SimpleRenderer['symbol'] = { type: 'esriSMS', style: 'esriSMSCircle', color: [0, 0, 0, 255], size: 6 };
const square: SimpleRenderer['symbol'] = { type: 'esriSMS', style: 'esriSMSSquare', color: [0, 0, 0, 255], size: 6 };

const layerWith = (symbol: SimpleRenderer['symbol'], visualVariables: VisualVariable[], transparency = 0) => {
  const style = drawingInfoToStyle({ renderer: { type: 'simple', symbol, visualVariables }, transparency }, OPTIONS);
  expect(validate(style.layers)).toEqual([]);
  return { layer: style.layers[0], warnings: style.warnings };
};

describe('visual variables', () => {
  it('size by data between two sizes, in pixels', () => {
    const { layer } = layerWith(circle, [{ type: 'sizeInfo', field: 'POB', minDataValue: 0, maxDataValue: 100, minSize: 6, maxSize: 30 }]);
    const radius = paintOf(layer)['circle-radius'];
    expect([0, 50, 100, 200].map((POB) => evaluate(radius, { POB }))).toEqual([4, 12, 20, 20]);
  });

  it('size by scale: an icon grows with zoom', () => {
    const { layer } = layerWith(square, [{ type: 'sizeInfo', valueExpression: '$view.scale', stops: [{ value: 1000000, size: 3 }, { value: 10000, size: 12 }] }]);
    const size = layoutOf(layer)['icon-size'];
    expect(evaluate(size, {}, scaleToZoom(1000000))).toBeCloseTo(0.5, 5);
    expect(evaluate(size, {}, scaleToZoom(10000))).toBeCloseTo(2, 5);
  });

  it('outline width only for the outline target', () => {
    const { layer } = layerWith({ type: 'esriSFS', style: 'esriSFSNull', outline: { type: 'esriSLS', color: [0, 0, 0, 255], width: 1 } }, [{ type: 'sizeInfo', target: 'outline', field: 'W', stops: [{ value: 0, size: 1.5 }, { value: 10, size: 3 }] }]);
    expect(evaluate(paintOf(layer)['line-width'], { W: 10 })).toBe(4);
  });

  it('color stops interpolate; opacity multiplies the layer transparency', () => {
    const { layer } = layerWith(circle, [
      { type: 'colorInfo', field: 'T', stops: [{ value: 0, color: [0, 0, 255, 255] }, { value: 10, color: [255, 0, 0, 255] }] },
      { type: 'opacityInfo', field: 'T', stops: [{ value: 0, opacity: 0.2 }, { value: 10, opacity: 1 }] },
    ], 50);
    expect(evaluate(paintOf(layer)['circle-color'], { T: 10 }, 10, 'color')).toMatchObject({ r: 1, g: 0, b: 0 });
    expect(evaluate(paintOf(layer)['circle-opacity'], { T: 0 })).toBeCloseTo(0.1, 5);
  });

  it('rotation: geographic as is, arithmetic from east counter-clockwise; also the legacy expression', () => {
    expect(evaluate(layoutOf(layerWith(square, [{ type: 'rotationInfo', field: 'R', rotationType: 'arithmetic' }]).layer)['icon-rotate'], { R: 0 })).toBe(90);
    const legacy = drawingInfoToStyle({ renderer: { type: 'simple', symbol: square, rotationExpression: '[RUMBO]', rotationType: 'geographic' } }, OPTIONS).layers[0];
    expect(evaluate(layoutOf(legacy)['icon-rotate'], { RUMBO: 45 })).toBe(45);
    expect(layoutOf(legacy)['icon-rotation-alignment']).toBe('map');
  });

  it('what it cannot apply is reported', () => {
    expect(layerWith(square, [{ type: 'colorInfo', field: 'T', stops: [{ value: 0, color: [0, 0, 0, 255] }] }]).warnings).toEqual(['Color visual variables do not tint icons or patterns.']);
  });
});
