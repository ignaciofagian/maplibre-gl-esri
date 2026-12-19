import { round } from '../core/units';
import type { StyleImage } from '../images/style-image';
import { base64, crc32, encodePng } from './png';
import type { LegendRampStop, Swatch, SwatchShape, SwatchStroke } from './types';

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escape = (value: string): string => value.replace(/[&<>"']/g, (char) => ESCAPES[char]!);

const attributes = (values: Record<string, string | number | undefined>): string =>
  Object.entries(values)
    .filter((entry): entry is [string, string | number] => entry[1] !== undefined)
    .map(([name, value]) => ` ${name}="${escape(String(value))}"`)
    .join('');

const svgDocument = (width: number, height: number, defs: string[], body: string): string =>
  `<svg xmlns="http://www.w3.org/2000/svg"${attributes({ width, height, viewBox: `0 0 ${width} ${height}` })}>${defs.length ? `<defs>${defs.join('')}</defs>` : ''}${body}</svg>`;

/** Ids from content, so that SVGs inlined in one page can only clash on identical definitions. */
const contentId = (prefix: string, content: string): string => `${prefix}-${crc32(new TextEncoder().encode(content)).toString(36)}`;

const hrefs = new WeakMap<StyleImage, string>();

/** A pixel image as a PNG data URL, a picture as its own URL. */
export const imageHref = (image: StyleImage): string => {
  if (image.kind === 'url') return image.url;
  const cached = hrefs.get(image);
  if (cached) return cached;
  const href = `data:image/png;base64,${base64(encodePng(image.width, image.height, image.data))}`;
  hrefs.set(image, href);
  return href;
};

const DEFAULT_TILE = 16;

const tileSize = (image: StyleImage): [number, number] =>
  image.kind === 'pixels' ? [image.width / image.pixelRatio, image.height / image.pixelRatio] : [image.width ?? image.height ?? DEFAULT_TILE, image.height ?? image.width ?? DEFAULT_TILE];

const strokeAttributes = (stroke: SwatchStroke | undefined) =>
  stroke
    ? {
        stroke: stroke.color,
        'stroke-width': stroke.width,
        'stroke-linecap': stroke.cap,
        'stroke-linejoin': stroke.join,
        'stroke-dasharray': stroke.dash?.join(' '),
      }
    : {};

const shapeSvg = (shape: SwatchShape, define: (id: string, definition: string) => void): string => {
  switch (shape.type) {
    case 'rect': {
      let fill = 'none';
      if (shape.fill?.type === 'color') fill = shape.fill.color;
      else if (shape.fill?.type === 'pattern') {
        const href = imageHref(shape.fill.image);
        const [width, height] = tileSize(shape.fill.image);
        const id = contentId('esri-pattern', `${width}x${height}:${href}`);
        define(id, `<pattern${attributes({ id, patternUnits: 'userSpaceOnUse', width, height })}><image${attributes({ href, width, height })}/></pattern>`);
        fill = `url(#${id})`;
      }
      return `<rect${attributes({ x: shape.x, y: shape.y, width: shape.width, height: shape.height, fill, ...strokeAttributes(shape.stroke) })}/>`;
    }
    case 'line':
      return `<line${attributes({ x1: shape.x1, y1: shape.y1, x2: shape.x2, y2: shape.y2, ...strokeAttributes(shape.stroke) })}/>`;
    case 'circle':
      return `<circle${attributes({ cx: shape.cx, cy: shape.cy, r: shape.r, fill: shape.fill, ...strokeAttributes(shape.stroke) })}/>`;
    case 'image':
      return `<image${attributes({
        href: imageHref(shape.image),
        x: round(shape.cx - shape.width / 2),
        y: round(shape.cy - shape.height / 2),
        width: shape.width,
        height: shape.height,
        transform: shape.rotate ? `rotate(${shape.rotate} ${shape.cx} ${shape.cy})` : undefined,
      })}/>`;
    case 'text':
      return `<text${attributes({ x: shape.x, y: shape.y, fill: shape.color, 'font-size': shape.size, 'font-family': 'sans-serif', 'text-anchor': 'middle', 'dominant-baseline': 'central' })}>${escape(shape.text)}</text>`;
  }
};

/** A swatch as a standalone SVG document: images are embedded as data URLs, pictures keep their URL. */
export const swatchToSvg = (swatch: Swatch): string => {
  const defs = new Map<string, string>();
  const body = swatch.shapes.map((shape) => shapeSvg(shape, (id, definition) => defs.set(id, definition))).join('');
  return svgDocument(swatch.width, swatch.height, [...defs.values()], body);
};

/** A vertical gradient through the stops. */
export const rampToSvg = (stops: LegendRampStop[], width: number, height: number): string => {
  const gradient = stops.map((stop) => `<stop${attributes({ offset: stop.offset, 'stop-color': stop.color, 'stop-opacity': stop.opacity })}/>`).join('');
  const id = contentId('esri-ramp', gradient);
  return svgDocument(width, height, [`<linearGradient${attributes({ id, x1: 0, y1: 0, x2: 0, y2: 1 })}>${gradient}</linearGradient>`], `<rect${attributes({ width, height, fill: `url(#${id})` })}/>`);
};
