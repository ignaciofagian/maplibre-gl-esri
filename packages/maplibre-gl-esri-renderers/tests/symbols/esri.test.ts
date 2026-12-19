import { describe, expect, it } from 'vitest';
import { esriHatchImage } from '../../src';
import { symbolParts } from '../../src/symbols';
import type { EsriSymbol, SimpleLineSymbol } from '../../src/types/esri';
import { testContext } from '../helpers';
import { rows } from '../images/pixels';

const parts = (symbol: EsriSymbol) => {
  const { context, warnings } = testContext();
  return { parts: symbolParts(symbol, context), images: context.images.images, warnings: [...warnings] };
};

const outline: SimpleLineSymbol = { type: 'esriSLS', style: 'esriSLSSolid', color: [0, 0, 0, 255], width: 1.5 };

describe('Esri simple symbols', () => {
  it('a solid fill and its outline, widths in pixels', () => {
    expect(parts({ type: 'esriSFS', style: 'esriSFSSolid', color: [255, 0, 0, 255], outline }).parts).toEqual([
      { kind: 'fill', role: 'fill', paint: { 'fill-color': 'rgba(255, 0, 0, 1)' }, layout: {} },
      { kind: 'line', role: 'outline', paint: { 'line-color': 'rgba(0, 0, 0, 1)', 'line-width': 2 }, layout: { 'line-join': 'round' }, fixed: { layout: { 'line-cap': 'round' } } },
    ]);
  });

  it('a hatch is a pattern image; null and transparent fills draw nothing', () => {
    const hatched = parts({ type: 'esriSFS', style: 'esriSFSDiagonalCross', color: [0, 0, 255, 255] });
    expect(hatched.parts).toEqual([{ kind: 'pattern', role: 'fill', paint: { 'fill-pattern': 'layer-image-0' }, layout: {} }]);
    expect(hatched.images).toHaveLength(1);
    expect(parts({ type: 'esriSFS', style: 'esriSFSNull', color: [0, 0, 255, 255] }).parts).toEqual([]);
    expect(parts({ type: 'esriSFS', style: 'esriSFSSolid', color: [0, 0, 255, 0] }).parts).toEqual([]);
  });

  it('esriHatchImage is the image a converted hatch uses; null for a solid or unknown style', () => {
    const hatched = parts({ type: 'esriSFS', style: 'esriSFSBackwardDiagonal', color: [0, 0, 255, 255] });
    const image = esriHatchImage('own', 'esriSFSBackwardDiagonal', [0, 0, 255, 1]);
    expect(image).toEqual({ ...hatched.images[0], id: 'own' });
    expect(esriHatchImage('own', 'esriSFSSolid', [0, 0, 255, 1])).toBeNull();
    expect(esriHatchImage('own', 'esriSFSUnknown', [0, 0, 255, 1])).toBeNull();
  });

  it('dashes in line widths, with butt caps', () => {
    expect(parts({ ...outline, style: 'esriSLSDashDot' }).parts[0]).toMatchObject({ role: 'stroke', fixed: { layout: { 'line-cap': 'butt' }, paint: { 'line-dasharray': [4, 3, 1, 3] } } });
  });

  it('a circle marker is native; its outline sits on the edge', () => {
    expect(parts({ type: 'esriSMS', style: 'esriSMSCircle', color: [0, 255, 0, 255], size: 12, outline, xoffset: 3, yoffset: 3 }).parts).toEqual([
      {
        kind: 'circle',
        role: 'marker',
        paint: { 'circle-color': 'rgba(0, 255, 0, 1)', 'circle-radius': 7, 'circle-stroke-color': 'rgba(0, 0, 0, 1)', 'circle-stroke-width': 2 },
        layout: {},
        fixed: { paint: { 'circle-translate': [4, -4] } },
        size: 16,
      },
    ]);
  });

  it('other shapes are icons, rotated clockwise from the Esri counter-clockwise angle', () => {
    const { parts: [icon], images } = parts({ type: 'esriSMS', style: 'esriSMSDiamond', color: [0, 0, 0, 255], size: 6, angle: 30 });
    expect(icon).toMatchObject({ kind: 'icon', layout: { 'icon-rotate': -30 }, size: 8 });
    const tile = rows(images[0]!);
    // Pointed at the top, full width at the middle.
    expect(tile.find((row) => /[#+]/.test(row))).toMatch(/^\.{5,}[#+]{1,4}\.{5,}$/);
    expect(tile[Math.floor(tile.length / 2)]).toMatch(/#{10,}/);
  });

  it('a path marker is fitted to its size; a bad path falls back to a circle', () => {
    expect(parts({ type: 'esriSMS', style: 'esriSMSPath', path: 'M0 0 L10 0 L5 10 Z', size: 9, color: [0, 0, 0, 255] }).parts[0]!.kind).toBe('icon');
    const fallback = parts({ type: 'esriSMS', style: 'esriSMSPath', path: 'M0 0 A1 1 0 0 1 2 2', color: [0, 0, 0, 255] });
    expect(fallback.parts[0]!.kind).toBe('circle');
    expect(fallback.warnings).toEqual(['Marker style esriSMSPath drawn as a circle.']);
  });

  it('pictures load from their data, at their size in pixels', () => {
    const { parts: [icon], images } = parts({ type: 'esriPMS', imageData: 'AAAA', contentType: 'image/png', width: 12, height: 12, xoffset: 0, yoffset: 6 });
    expect(icon).toMatchObject({ kind: 'icon', layout: { 'icon-offset': [0, -8] }, size: 16 });
    expect(images).toEqual([{ id: 'layer-image-0', kind: 'url', url: 'data:image/png;base64,AAAA', width: 16 }]);
    expect(parts({ type: 'esriPFS', url: 'https://example.com/p.png', width: 6, xscale: 2 }).images).toEqual([{ id: 'layer-image-0', kind: 'url', url: 'https://example.com/p.png', width: 16 }]);
  });

  it('a text symbol: font, size, halo and offset in ems', () => {
    expect(
      parts({ type: 'esriTS', text: 'A', color: [0, 0, 0, 255], haloColor: [255, 255, 255, 255], haloSize: 1.5, font: { family: 'Verdana', size: 9, weight: 'bold' }, yoffset: 9 }).parts[0],
    ).toMatchObject({
      kind: 'text',
      paint: { 'text-halo-width': 2, 'text-halo-color': 'rgba(255, 255, 255, 1)' },
      layout: { 'text-field': 'A', 'text-font': ['Verdana Bold'], 'text-size': 12, 'text-offset': [0, -1] },
    });
  });
});
