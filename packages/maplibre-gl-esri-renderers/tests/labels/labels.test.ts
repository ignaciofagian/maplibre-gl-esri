import { describe, expect, it } from 'vitest';
import { drawingInfoToStyle, scaleToZoom } from '../../src';
import type { LabelClass } from '../../src/types/esri';
import { evaluate, filterOf, keeps, layoutOf, OPTIONS, paintOf, validate } from '../helpers';

const symbol: LabelClass['symbol'] = { type: 'esriTS', color: [0, 0, 0, 255], haloColor: [255, 255, 255, 255], haloSize: 1, font: { family: 'Arial', size: 9 } };

const labels = (...labelingInfo: LabelClass[]) => drawingInfoToStyle({ labelingInfo }, OPTIONS);

describe('labels', () => {
  it('a legacy expression, a placement, a where clause and a scale range', () => {
    const { layers } = labels({ labelExpression: '[NOMBRE]', labelPlacement: 'esriServerPointLabelPlacementAboveRight', where: "TIPO = 'ciudad'", minScale: 500000, maxScale: 5000, symbol });
    expect(validate(layers)).toEqual([]);
    const [layer] = layers;
    expect(layer).toMatchObject({ id: 'layer-label-0', type: 'symbol', minzoom: scaleToZoom(500000), maxzoom: scaleToZoom(5000) });
    expect(evaluate(layoutOf(layer)['text-field'], { NOMBRE: 'Salto' })).toBe('Salto');
    expect(layoutOf(layer)).toMatchObject({ 'text-anchor': 'bottom-left', 'text-font': ['Arial Regular'], 'text-size': 12, 'text-offset': [0.5, -0.5] });
    expect(paintOf(layer)).toMatchObject({ 'text-halo-width': 1.333 });
    expect(keeps(filterOf(layer), { TIPO: 'ciudad' })).toBe(true);
    expect(keeps(filterOf(layer), { TIPO: 'pueblo' })).toBe(false);
  });

  it('Arcade and {field} templates', () => {
    const { layers } = labels({ labelExpressionInfo: { expression: '$feature.nombre + " " + $feature.depto' }, symbol }, { labelExpressionInfo: { value: '{nombre} ({depto})' }, symbol });
    expect(evaluate(layoutOf(layers[0])['text-field'], { nombre: 'Rivera', depto: 'RV' })).toBe('Rivera RV');
    expect(evaluate(layoutOf(layers[1])['text-field'], { nombre: 'Rivera', depto: 'RV' })).toBe('Rivera (RV)');
  });

  it('along lines, repeated at their distance; no deconfliction allows overlaps', () => {
    const { layers } = labels({ labelExpression: '[RUTA]', labelPlacement: 'esriServerLinePlacementAboveAlong', repeatLabelDistance: 150, deconflictionStrategy: 'none', symbol });
    expect(layoutOf(layers[0])).toMatchObject({ 'symbol-placement': 'line', 'symbol-spacing': 200, 'text-allow-overlap': true });
  });

  it('a CIM text symbol', () => {
    const { layers } = labels({
      labelExpression: '[A]',
      symbol: {
        type: 'CIMSymbolReference',
        symbol: {
          type: 'CIMTextSymbol',
          fontFamilyName: 'Tahoma',
          fontStyleName: 'Bold Italic',
          height: 7.5,
          haloSize: 1,
          haloSymbol: { type: 'CIMPolygonSymbol', symbolLayers: [{ type: 'CIMSolidFill', color: [255, 255, 255, 255] }] },
          symbol: { type: 'CIMPolygonSymbol', symbolLayers: [{ type: 'CIMSolidFill', color: [168, 168, 0, 255] }] },
        },
      },
    });
    expect(layers[0]).toMatchObject({ layout: { 'text-font': ['Tahoma Bold Italic'], 'text-size': 10 }, paint: { 'text-color': 'rgba(168, 168, 0, 1)', 'text-halo-color': 'rgba(255, 255, 255, 1)' } });
  });

  it('a class it cannot read is skipped with a warning; labels can be turned off', () => {
    const style = labels({ labelExpression: '[A]', where: "A LIKE 'x_y'", symbol }, { labelExpression: '[B]', symbol });
    expect(style.layers.map((layer) => layer.id)).toEqual(['layer-label-1']);
    expect(style.warnings).toEqual(["Label class 0 skipped: LIKE pattern x_y is not supported."]);
    expect(drawingInfoToStyle({ labelingInfo: [{ labelExpression: '[A]', symbol }] }, { ...OPTIONS, labels: false }).layers).toEqual([]);
  });

  it('fonts follow the textFont option', () => {
    const { layers } = drawingInfoToStyle({ labelingInfo: [{ labelExpression: '[A]', symbol }] }, { ...OPTIONS, textFont: () => ['Noto Sans Regular'] });
    expect(layoutOf(layers[0])['text-font']).toEqual(['Noto Sans Regular']);
  });
});
