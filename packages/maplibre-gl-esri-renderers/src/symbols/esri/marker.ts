import { fromEsriColor, isVisible, type Rgba } from '../../core/color';
import type { Context } from '../../core/context';
import type { Part } from '../../core/part';
import { pt } from '../../core/units';
import { iconImage } from '../../images/icon';
import type { Point, Shape } from '../../images/raster';
import { parseSvgPath } from '../../images/svg-path';
import type { PictureMarkerSymbol, SimpleMarkerSymbol } from '../../types/esri';
import { circlePart, iconPart } from '../parts';
import { pictureImage } from './picture';

type Outline = { color: Rgba; width: number } | null;

const square = (h: number): Point[][] => [[[-h, -h], [h, -h], [h, h], [-h, h]]];

/** Each Esri marker shape, `size` pixels wide, around (0, 0) with y down. */
const SHAPES: Record<string, (size: number, fill: Rgba | null, outline: Outline, path?: string) => Shape[] | null> = {
  esriSMSSquare: (size, fill, outline) => [{ rings: square(size / 2), ...(fill ? { fill } : {}), ...(outline ? { stroke: outline } : {}) }],
  esriSMSDiamond: (size, fill, outline) => {
    const h = size / 2;
    return [{ rings: [[[0, -h], [h, 0], [0, h], [-h, 0]]], ...(fill ? { fill } : {}), ...(outline ? { stroke: outline } : {}) }];
  },
  esriSMSTriangle: (size, fill, outline) => {
    const h = size / 2;
    return [{ rings: [[[0, -h], [h, h], [-h, h]]], ...(fill ? { fill } : {}), ...(outline ? { stroke: outline } : {}) }];
  },
  esriSMSCross: (size, fill, outline) => {
    const h = size / 2;
    return [{ paths: [[[-h, 0], [h, 0]], [[0, -h], [0, h]]], stroke: outline ?? { color: fill ?? [0, 0, 0, 1], width: 1 } }];
  },
  esriSMSX: (size, fill, outline) => {
    const h = size / 2;
    return [{ paths: [[[-h, -h], [h, h]], [[-h, h], [h, -h]]], stroke: outline ?? { color: fill ?? [0, 0, 0, 1], width: 1 } }];
  },
  esriSMSPath: (size, fill, outline, path) => {
    const lines = path ? parseSvgPath(path) : null;
    if (!lines) return null;
    const points = lines.flat();
    const [xs, ys] = [points.map(([x]) => x), points.map(([, y]) => y)];
    const [cx, cy] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
    const scale = size / Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1e-9);
    const rings = lines.map((line) => line.map(([x, y]) => [(x - cx) * scale, (y - cy) * scale] as const));
    return [{ rings, ...(fill ? { fill } : {}), ...(outline ? { stroke: outline } : {}) }];
  },
};

const outlineOf = (symbol: SimpleMarkerSymbol): Outline => {
  const color = fromEsriColor(symbol.outline?.color);
  const width = pt(symbol.outline?.width ?? 1);
  return symbol.outline && symbol.outline.style !== 'esriSLSNull' && isVisible(color) && width > 0 ? { color, width } : null;
};

/** Esri offsets go up; MapLibre's go down. */
const offsetOf = (x?: number, y?: number): [number, number] => [pt(x ?? 0), -pt(y ?? 0)];

export const simpleMarkerSymbol = (symbol: SimpleMarkerSymbol, context: Context): Part[] => {
  const size = pt(symbol.size ?? 8);
  const color = fromEsriColor(symbol.color);
  const fill = isVisible(color) ? color : null;
  const outline = outlineOf(symbol);
  const style = symbol.style ?? 'esriSMSCircle';
  const offset = offsetOf(symbol.xoffset, symbol.yoffset);
  const shapes = SHAPES[style]?.(size, fill, outline, symbol.path);
  if (!shapes) {
    if (style !== 'esriSMSCircle') context.warn(`Marker style ${style} drawn as a circle.`);
    return [circlePart({ color: fill, radius: size / 2, stroke: outline, translate: offset })];
  }
  const key = `marker:${style}:${size}:${fill?.join(',')}:${outline?.color.join(',')}:${outline?.width}:${symbol.path ?? ''}`;
  return [iconPart({ image: context.images.add(key, (id) => iconImage(id, shapes)), size, rotate: -(symbol.angle ?? 0), offset })];
};

export const pictureMarkerSymbol = (symbol: PictureMarkerSymbol, context: Context): Part[] => {
  const width = pt(symbol.width ?? symbol.height ?? 16);
  const image = pictureImage(symbol, { width }, context);
  return image ? [iconPart({ image, size: width, rotate: -(symbol.angle ?? 0), offset: offsetOf(symbol.xoffset, symbol.yoffset) })] : [];
};
