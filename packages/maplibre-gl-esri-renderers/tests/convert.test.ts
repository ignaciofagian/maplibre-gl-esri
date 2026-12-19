import { describe, expect, it } from 'vitest';
import { drawingInfoToStyle, layerToStyle, scaleToZoom, type EsriDrawingInfo } from '../src';
import landUse from './fixtures/land-use.json';
import landUseCim from './fixtures/land-use-cim.json';
import { evaluate, filterOf, keeps, OPTIONS, paintOf, validate } from './helpers';

const fillColorOf = (info: EsriDrawingInfo, properties: Record<string, string | number>) => {
  const layer = drawingInfoToStyle(info, OPTIONS).layers.find((candidate) => candidate.id.includes('-fill-'));
  return keeps(filterOf(layer), properties) ? evaluate(paintOf(layer)['fill-color'], properties) : null;
};

describe('land use: hatched in the plain drawingInfo, hatches disabled in CIM', () => {
  const commercial = { CODE: 2, NAME: 'Commercial' };

  it('the plain drawingInfo: hatched classes as patterns', () => {
    const style = drawingInfoToStyle(landUse as EsriDrawingInfo, OPTIONS);
    expect(validate(style.layers)).toEqual([]);
    expect(style.layers.map((layer) => layer.type)).toEqual(['fill', 'fill', 'line', 'symbol']);
    expect(fillColorOf(landUse as EsriDrawingInfo, commercial)).toBeNull();
    expect(fillColorOf(landUse as EsriDrawingInfo, { CODE: 9, NAME: 'Unknown' })).toBe('rgba(204, 204, 204, 1)');
  });

  it('the CIM symbols, as the server draws them: the hatches are off', () => {
    const style = drawingInfoToStyle(landUseCim as EsriDrawingInfo, OPTIONS);
    expect(validate(style.layers)).toEqual([]);
    expect(style.layers.map((layer) => layer.type)).toEqual(['fill', 'line', 'symbol']);
    expect(style.images).toEqual([]);
    expect(fillColorOf(landUseCim as EsriDrawingInfo, commercial)).toBe('rgba(204, 63, 63, 1)');
    expect(fillColorOf(landUseCim as EsriDrawingInfo, { CODE: 6, NAME: 'Agriculture' })).toBe('rgba(255, 170, 0, 1)');
    expect(fillColorOf(landUseCim as EsriDrawingInfo, { CODE: 9, NAME: 'Unknown' })).toBe('rgba(204, 204, 204, 1)');
    expect(style.warnings).toEqual([]);
  });
});

describe('layerToStyle', () => {
  it("adds the layer's scale range and definition expression to every layer", () => {
    const style = layerToStyle(
      { minScale: 1000000, maxScale: 0, definitionExpression: 'ACTIVO = 1', drawingInfo: { transparency: 25, renderer: { type: 'simple', symbol: { type: 'esriSFS', style: 'esriSFSSolid', color: [0, 0, 0, 255] } } } },
      { ...OPTIONS, sourceLayer: 'zonas' },
    );
    expect(validate(style.layers)).toEqual([]);
    expect(style.layers[0]).toMatchObject({ 'source-layer': 'zonas', minzoom: scaleToZoom(1000000), filter: ['==', ['to-number', ['get', 'ACTIVO']], 1], paint: { 'fill-opacity': 0.75 } });
  });

  it('a definition expression it cannot read is reported and left out', () => {
    const style = layerToStyle({ definitionExpression: "A LIKE '_'", drawingInfo: {} }, OPTIONS);
    expect(style.warnings).toEqual(['Definition expression not applied: LIKE pattern _ is not supported.']);
  });
});
