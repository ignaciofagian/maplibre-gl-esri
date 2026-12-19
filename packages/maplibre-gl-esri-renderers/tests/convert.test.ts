import { describe, expect, it } from 'vitest';
import type { LayerSpecification } from '@maplibre/maplibre-gl-style-spec';
import { drawingInfoToStyle, layerToStyle, scaleToZoom, type EsriDrawingInfo, type UniqueValueRenderer } from '../src';
import landUse from './fixtures/land-use.json';
import landUseCim from './fixtures/land-use-cim.json';
import { evaluate, filterOf, keeps, OPTIONS, paintOf, validate } from './helpers';

type Properties = Record<string, string | number>;

const shownAt = (layer: LayerSpecification, zoom: number): boolean => zoom >= (layer.minzoom ?? 0) && zoom < (layer.maxzoom ?? 24);

/** The values of a paint property that the layers of a type draw for a feature at a zoom. */
const drawn = (layers: LayerSpecification[], type: string, property: string, properties: Properties, zoom = 10): unknown[] =>
  layers.filter((layer) => layer.type === type && property in paintOf(layer) && shownAt(layer, zoom) && keeps(filterOf(layer), properties, zoom)).map((layer) => evaluate(paintOf(layer)[property], properties, zoom));

const fillColorOf = (info: EsriDrawingInfo, properties: Properties, zoom?: number) => drawn(drawingInfoToStyle(info, OPTIONS).layers, 'fill', 'fill-color', properties, zoom)[0] ?? null;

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
    expect(style.layers.map((layer) => layer.type)).toEqual(['fill', 'fill', 'fill', 'line', 'line', 'symbol']);
    expect(style.images).toEqual([]);
    expect(fillColorOf(landUseCim as EsriDrawingInfo, commercial, 14)).toBe('rgba(204, 63, 63, 1)');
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

describe('land use in CIM: Commercial and Mixed use switch symbol at 1:100,000', () => {
  const style = drawingInfoToStyle(landUseCim as EsriDrawingInfo, OPTIONS);
  const boundary = scaleToZoom(100000);
  const far = boundary - 0.5;
  const near = boundary + 0.5;
  const commercial = { CODE: 2, NAME: 'Commercial' };
  const mixed = { CODE: 3, NAME: 'Mixed Use' };

  it('out of 1:100,000, the alternate symbol: plain red, no outline', () => {
    for (const feature of [commercial, mixed]) {
      expect(drawn(style.layers, 'fill', 'fill-color', feature, far)).toEqual(['rgba(255, 79, 79, 1)']);
      expect(drawn(style.layers, 'line', 'line-color', feature, far)).toEqual([]);
    }
  });

  it('within 1:100,000, the primary symbol: its own fill and a red outline', () => {
    expect(drawn(style.layers, 'fill', 'fill-color', commercial, near)).toEqual(['rgba(204, 63, 63, 1)']);
    expect(drawn(style.layers, 'fill', 'fill-color', mixed, near)).toEqual(['rgba(255, 115, 115, 1)']);
    expect(drawn(style.layers, 'line', 'line-color', commercial, near)).toEqual(['rgba(255, 0, 0, 1)']);
  });

  it('the classes without alternates keep one layer per part, at every zoom', () => {
    const residential = { CODE: 1, NAME: 'Residential' };
    for (const zoom of [far, near]) {
      expect(drawn(style.layers, 'fill', 'fill-color', residential, zoom)).toEqual(['rgba(255, 235, 175, 1)']);
      expect(drawn(style.layers, 'line', 'line-color', residential, zoom)).toEqual(['rgba(230, 200, 120, 1)']);
      expect(drawn(style.layers, 'fill', 'fill-color', { CODE: 9, NAME: 'Unknown' }, zoom)).toEqual(['rgba(204, 204, 204, 1)']);
    }
    expect(style.layers.filter((layer) => layer.minzoom === undefined && layer.maxzoom === undefined).map((layer) => layer.id)).toEqual(['layer-fill-0', 'layer-line-1']);
  });

  it('the bands follow the drawing order: fills, then outlines, then labels', () => {
    expect(style.layers.map((layer) => [layer.id, layer.minzoom, layer.maxzoom])).toEqual([
      ['layer-fill-0', undefined, undefined],
      ['layer-scale0-fill-0', undefined, boundary],
      ['layer-scale1-fill-0', boundary, undefined],
      ['layer-line-1', undefined, undefined],
      ['layer-scale1-line-1', boundary, undefined],
      ['layer-label-0', scaleToZoom(50000), undefined],
    ]);
  });

  it('without the alternates, the renderer is drawn as before', () => {
    const renderer = landUseCim.renderer as UniqueValueRenderer;
    const plain = {
      ...(landUseCim as EsriDrawingInfo),
      renderer: { ...renderer, uniqueValueInfos: renderer.uniqueValueInfos!.map(({ alternateSymbols: _, ...info }) => ({ ...info, symbol: info.symbol && { ...info.symbol, minScale: 0 } })) },
    } as EsriDrawingInfo;
    expect(drawingInfoToStyle(plain, OPTIONS).layers.map((layer) => layer.id)).toEqual(['layer-fill-0', 'layer-line-1', 'layer-label-0']);
  });

  it('visual variables apply to every band', () => {
    const renderer = { ...(landUseCim.renderer as UniqueValueRenderer), visualVariables: [{ type: 'opacityInfo' as const, field: 'SHARE', stops: [{ value: 0, opacity: 0.2 }, { value: 1, opacity: 1 }] }] };
    const layers = drawingInfoToStyle({ renderer }, OPTIONS).layers;
    expect(validate(layers)).toEqual([]);
    expect(layers.map((layer) => evaluate(paintOf(layer)[`${layer.type}-opacity`], { SHARE: 0 }))).toEqual([0.2, 0.2, 0.2, 0.2, 0.2]);
  });
});
