import { describe, expect, it } from 'vitest';
import type { Rgba } from '../../src/core/color';
import { scaleToZoom } from '../../src/core/units';
import { scaleBands } from '../../src/layers/scale-bands';
import type { ScaledClassifier } from '../../src/renderers/classifier';
import { partsAt, symbolAt, type ScaledParts } from '../../src/symbols/scaled';
import { fillPart } from '../../src/symbols/parts';

const symbol = (color: Rgba, minScale = 0, maxScale = 0): ScaledParts => ({ parts: [fillPart(color)], minScale, maxScale });

const RED: Rgba = [255, 0, 0, 1];
const DARK: Rgba = [128, 0, 0, 1];
const GREEN: Rgba = [0, 255, 0, 1];
const GREY: Rgba = [128, 128, 128, 1];

const classifier = (classes: ScaledParts[][], fallback: ScaledParts[] = []): ScaledClassifier => ({ classes, fallback, select: (values, fallback) => values[0] ?? fallback });

/** Each band's fill color per class and for the default symbol, null where it draws nothing. */
const colors = (bands: ReturnType<typeof scaleBands>) =>
  bands.map(({ classifier: { classes, fallback } }) => [...classes, fallback].map((parts) => parts[0]?.paint['fill-color'] ?? null));

describe('symbolAt', () => {
  const symbols = [symbol(DARK, 100000), symbol(RED, 0, 100000)];

  it('picks the first symbol whose range holds the scale', () => {
    expect(symbolAt(symbols, 50000)).toBe(0);
    expect(symbolAt(symbols, 500000)).toBe(1);
  });

  it('the primary symbol wins at the scale both ranges hold', () => {
    expect(symbolAt(symbols, 100000)).toBe(0);
  });

  it('no symbol out of every range', () => {
    expect(partsAt([symbol(DARK, 100000)], 500000)).toBeNull();
    expect(partsAt([symbol(DARK)], 500000)).toEqual([fillPart(DARK)]);
  });
});

describe('scaleBands', () => {
  it('classes without scale ranges stay in one band, at every zoom', () => {
    const bands = scaleBands(classifier([[symbol(RED)], [symbol(GREEN)]], [symbol(GREY)]));
    expect(bands).toHaveLength(1);
    expect(bands[0]).toMatchObject({ key: '', zooms: {} });
    expect(colors(bands)).toEqual([['rgba(255, 0, 0, 1)', 'rgba(0, 255, 0, 1)', 'rgba(128, 128, 128, 1)']]);
  });

  it('a class with an alternate symbol gets a band per side of its scale; the others keep theirs', () => {
    const bands = scaleBands(classifier([[symbol(GREEN)], [symbol(DARK, 100000), symbol(RED, 0, 100000)]], [symbol(GREY)]));
    expect(bands.map(({ key, zooms }) => [key, zooms])).toEqual([
      ['', {}],
      ['scale0', { maxzoom: scaleToZoom(100000) }],
      ['scale1', { minzoom: scaleToZoom(100000) }],
    ]);
    expect(colors(bands)).toEqual([
      ['rgba(0, 255, 0, 1)', null, 'rgba(128, 128, 128, 1)'],
      [null, 'rgba(255, 0, 0, 1)', null],
      [null, 'rgba(128, 0, 0, 1)', null],
    ]);
  });

  it('a class draws nothing where none of its symbols does', () => {
    const bands = scaleBands(classifier([[symbol(DARK, 100000)]]));
    expect(colors(bands)).toEqual([[null, null], [null, null], ['rgba(128, 0, 0, 1)', null]]);
  });

  it('neighbouring ranges that draw the same symbols are one band', () => {
    // The alternate's limit never shows: the primary symbol draws at every scale.
    const bands = scaleBands(classifier([[symbol(DARK, 100000), symbol(RED, 0, 100000)], [symbol(GREEN), symbol(GREY, 0, 500000)]]));
    expect(bands.map(({ zooms }) => zooms)).toEqual([{}, { maxzoom: scaleToZoom(100000) }, { minzoom: scaleToZoom(100000) }]);
  });
});
