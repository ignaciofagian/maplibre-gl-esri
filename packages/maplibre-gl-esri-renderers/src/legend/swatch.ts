import type { Constant } from '../core/expression';
import type { Part } from '../core/part';
import { round } from '../core/units';
import type { StyleImage } from '../images/style-image';
import type { LegendGeometry, Swatch, SwatchShape, SwatchStroke } from './types';

export interface SwatchBox {
  /** Default side, CSS pixels. */
  size: number;
  /** Largest side. */
  maxSize: number;
}

export type ImageLookup = (id: string) => StyleImage | undefined;

const num = (value: Constant | undefined, fallback: number): number => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);
const text = (value: Constant | undefined, fallback: string): string => (typeof value === 'string' ? value : fallback);
const numbers = (value: Constant | undefined): number[] | null => (Array.isArray(value) && value.every((item) => typeof item === 'number') ? [...(value as readonly number[])] : null);

const CAPS = ['butt', 'round', 'square'] as const;
const JOINS = ['bevel', 'round', 'miter'] as const;
const oneOf = <T extends string>(options: readonly T[], value: Constant | undefined, fallback: T): T => (options.find((option) => option === value) ?? fallback);

/** What a symbol is drawn on, from its parts: fills and outlines are polygons, strokes lines. */
export const inferGeometry = (parts: Part[]): LegendGeometry => {
  if (parts.some((part) => part.kind === 'fill' || part.kind === 'pattern' || part.role === 'outline')) return 'polygon';
  return parts.some((part) => part.kind === 'line') ? 'line' : 'point';
};

/** The parts with their markers (or line strokes) `size` pixels big, as size visual variables draw them; null when nothing resizes. */
export const resizeParts = (parts: Part[], size: number): Part[] | null => {
  let resized = false;
  const result = parts.map((part): Part => {
    if (part.kind === 'circle') {
      resized = true;
      return { ...part, paint: { ...part.paint, 'circle-radius': Math.max(0, size / 2 - num(part.paint['circle-stroke-width'], 0) / 2) } };
    }
    if (part.kind === 'icon') {
      resized = true;
      return { ...part, layout: { ...part.layout, 'icon-size': round(size / (part.size || size)) } };
    }
    if (part.kind === 'line' && part.role === 'stroke') {
      resized = true;
      return { ...part, paint: { ...part.paint, 'line-width': size } };
    }
    return part;
  });
  return resized ? result : null;
};

const strokeOf = (part: Part, scale: number): SwatchStroke => {
  const width = round(num(part.paint['line-width'], 1) * scale);
  const dash = numbers(part.fixed?.paint?.['line-dasharray']);
  return {
    color: text(part.paint['line-color'], 'black'),
    width,
    // MapLibre counts dashes in line widths.
    ...(dash ? { dash: dash.map((length) => round(length * width)) } : {}),
    cap: oneOf(CAPS, part.fixed?.layout?.['line-cap'], 'butt'),
    join: oneOf(JOINS, part.layout['line-join'], 'miter'),
  };
};

interface Marker {
  /** Width and height it takes, unscaled. */
  extent: number;
  draw(cx: number, cy: number, scale: number): SwatchShape;
}

/** The CSS size of an image: pixels by their ratio, pictures by the size they ask for. */
const imageSize = (image: StyleImage, fallback: number): [number, number] => {
  if (image.kind === 'pixels') return [image.width / image.pixelRatio, image.height / image.pixelRatio];
  return [image.width ?? image.height ?? fallback, image.height ?? image.width ?? fallback];
};

const markerOf = (part: Part, images: ImageLookup): Marker | null => {
  if (part.kind === 'circle') {
    // MapLibre draws the stroke outside the radius; SVG centers it on the edge.
    const radius = num(part.paint['circle-radius'], 0);
    const strokeWidth = num(part.paint['circle-stroke-width'], 0);
    return {
      extent: 2 * (radius + strokeWidth),
      draw: (cx, cy, scale) => ({
        type: 'circle',
        cx,
        cy,
        r: round((radius + strokeWidth / 2) * scale),
        fill: text(part.paint['circle-color'], 'black'),
        ...(strokeWidth > 0 ? { stroke: { color: text(part.paint['circle-stroke-color'], 'black'), width: round(strokeWidth * scale), cap: 'butt', join: 'miter' } } : {}),
      }),
    };
  }
  if (part.kind === 'icon') {
    const image = images(text(part.layout['icon-image'], ''));
    if (!image) return null;
    const factor = num(part.layout['icon-size'], 1);
    const [width, height] = imageSize(image, part.size ?? 16).map((side) => side * factor) as [number, number];
    return {
      extent: Math.max(width, height),
      draw: (cx, cy, scale) => ({ type: 'image', cx, cy, width: round(width * scale), height: round(height * scale), rotate: num(part.layout['icon-rotate'], 0), image }),
    };
  }
  if (part.kind === 'text') {
    const size = num(part.layout['text-size'], 12);
    return {
      extent: size,
      draw: (cx, cy, scale) => ({ type: 'text', x: cx, y: cy, text: text(part.layout['text-field'], ''), color: text(part.paint['text-color'], 'black'), size: round(size * scale) }),
    };
  }
  return null;
};

/**
 * A symbol's swatch: fills and outlines as a square, line strokes as a horizontal line
 * (as outlines on polygon layers), markers centered. Bigger symbols get a bigger box,
 * up to `maxSize`, and are scaled down beyond it.
 */
export const buildSwatch = (parts: Part[], geometry: LegendGeometry, images: ImageLookup, box: SwatchBox): Swatch => {
  const markers = new Map(parts.map((part) => [part, markerOf(part, images)] as const));
  const asOutline = (part: Part) => geometry === 'polygon' || part.role === 'outline';
  const strokeExtent = (part: Part) => num(part.paint['line-width'], 1) + 2 * Math.abs(num(part.paint['line-offset'], 0));
  const needed = Math.max(
    ...[...markers.values()].map((marker) => marker?.extent ?? 0),
    ...parts.filter((part) => part.kind === 'line' && !asOutline(part)).map(strokeExtent),
  );
  const side = round(Math.min(box.maxSize, Math.max(box.size, needed)));
  const scale = needed > side ? side / needed : 1;
  const center = side / 2;
  const outlines = parts.filter((part) => part.kind === 'line' && asOutline(part)).map((part) => num(part.paint['line-width'], 1));
  // Outlines stay inside the box.
  const inset = round(Math.min(side / 4, Math.max(0, ...outlines) / 2));
  const square = { x: inset, y: inset, width: round(side - 2 * inset), height: round(side - 2 * inset) };
  const shapes = parts.flatMap((part): SwatchShape[] => {
    switch (part.kind) {
      case 'fill':
        return [{ type: 'rect', ...square, fill: { type: 'color', color: text(part.paint['fill-color'], 'black') } }];
      case 'pattern': {
        const image = images(text(part.paint['fill-pattern'], ''));
        return image ? [{ type: 'rect', ...square, fill: { type: 'pattern', image } }] : [];
      }
      case 'line': {
        if (asOutline(part)) return [{ type: 'rect', ...square, stroke: strokeOf(part, 1) }];
        const stroke = strokeOf(part, scale);
        const y = round(center + num(part.paint['line-offset'], 0) * scale);
        const end = stroke.cap === 'butt' ? 0 : stroke.width / 2;
        return [{ type: 'line', x1: end, y1: y, x2: round(side - end), y2: y, stroke }];
      }
      default: {
        const marker = markers.get(part);
        return marker ? [marker.draw(center, center, scale)] : [];
      }
    }
  });
  return { width: side, height: side, shapes };
};
