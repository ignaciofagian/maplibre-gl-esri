import { describe, expect, it } from 'vitest';
import { legend, swatchToSvg, type LegendEntry, type RendererSymbol } from '../../src';

const entryOf = (symbol: RendererSymbol): LegendEntry => {
  const [entry] = legend({ renderer: { type: 'simple', symbol } }).items;
  if (entry?.kind !== 'entry') throw new Error('No entry');
  return entry;
};

const SVG = 'xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 20 20"';

const decode = (dataUrl: string): Uint8Array => Uint8Array.from(atob(dataUrl.replace(/^data:image\/png;base64,/, '')), (char) => char.charCodeAt(0));

describe('swatch SVGs', () => {
  it('a fill: a square filled, then outlined inside the box', () => {
    const { svg } = entryOf({ type: 'esriSFS', style: 'esriSFSSolid', color: [255, 0, 0, 255], outline: { type: 'esriSLS', style: 'esriSLSSolid', color: [0, 0, 0, 255], width: 1.5 } });
    expect(svg).toBe(
      `<svg ${SVG}>` +
        '<rect x="1" y="1" width="18" height="18" fill="rgba(255, 0, 0, 1)"/>' +
        '<rect x="1" y="1" width="18" height="18" fill="none" stroke="rgba(0, 0, 0, 1)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>' +
        '</svg>',
    );
  });

  it('a hatch: a pattern of the tile, embedded as a PNG data URL', () => {
    const { svg } = entryOf({ type: 'esriSFS', style: 'esriSFSHorizontal', color: [0, 0, 255, 255] });
    const id = svg.match(/<pattern id="(esri-pattern-[a-z0-9]+)" patternUnits="userSpaceOnUse" width="4" height="4">/)?.[1];
    expect(id).toBeDefined();
    expect(svg).toContain(`<rect x="0" y="0" width="20" height="20" fill="url(#${id})"/>`);
    const href = svg.match(/<image href="(data:image\/png;base64,[^"]+)" width="4" height="4"\/>/)?.[1];
    expect([...decode(href!).subarray(1, 4)].map((code) => String.fromCharCode(code)).join('')).toBe('PNG');
    expect(svg).not.toMatch(/https?:\/\/(?!www\.w3\.org)/);
  });

  it('a dashed line: horizontal across the box, dashes in pixels, butt caps', () => {
    const { svg } = entryOf({ type: 'esriSLS', style: 'esriSLSDash', color: [0, 0, 255, 255], width: 2 });
    expect(svg).toBe(
      `<svg ${SVG}><line x1="0" y1="10" x2="20" y2="10" stroke="rgba(0, 0, 255, 1)" stroke-width="2.667" stroke-linecap="butt" stroke-linejoin="round" stroke-dasharray="10.668 8.001"/></svg>`,
    );
  });

  it('a circle: centered, its outline on the edge as ArcGIS draws it', () => {
    const { svg } = entryOf({ type: 'esriSMS', style: 'esriSMSCircle', color: [0, 255, 0, 255], size: 12, outline: { type: 'esriSLS', style: 'esriSLSSolid', color: [0, 0, 0, 255], width: 1 } });
    expect(svg).toBe(`<svg ${SVG}><circle cx="10" cy="10" r="8" fill="rgba(0, 255, 0, 1)" stroke="rgba(0, 0, 0, 1)" stroke-width="1.333" stroke-linecap="butt" stroke-linejoin="miter"/></svg>`);
  });

  it('an icon: centered, rotated, its pixels embedded', () => {
    const { svg, swatch } = entryOf({ type: 'esriSMS', style: 'esriSMSSquare', color: [0, 0, 0, 255], size: 9, angle: 30 });
    expect(swatch.shapes).toMatchObject([{ type: 'image', cx: 10, cy: 10, width: 13, height: 13, rotate: -30 }]);
    expect(svg).toMatch(/^<svg [^>]+><image href="data:image\/png;base64,[A-Za-z0-9+/=]+" x="3.5" y="3.5" width="13" height="13" transform="rotate\(-30 10 10\)"\/><\/svg>$/);
  });

  it('a picture keeps its URL, escaped', () => {
    const { svg } = entryOf({ type: 'esriPMS', url: 'https://example.com/a.png?x=1&y=2', width: 15 });
    expect(svg).toContain('<image href="https://example.com/a.png?x=1&amp;y=2" x="0" y="0" width="20" height="20"/>');
  });

  it('swatchToSvg draws a structured swatch a consumer built or changed', () => {
    expect(swatchToSvg({ width: 10, height: 10, shapes: [{ type: 'text', x: 5, y: 5, text: 'A<B', color: 'red', size: 8 }] })).toBe(
      '<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 10 10"><text x="5" y="5" fill="red" font-size="8" font-family="sans-serif" text-anchor="middle" dominant-baseline="central">A&lt;B</text></svg>',
    );
  });
});
