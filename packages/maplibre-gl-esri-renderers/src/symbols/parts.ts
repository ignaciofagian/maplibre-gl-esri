import { css, TRANSPARENT, type Rgba } from '../core/color';
import type { Constant } from '../core/expression';
import type { Part, PartRole } from '../core/part';
import { round } from '../core/units';

export const fillPart = (color: Rgba): Part => ({ kind: 'fill', role: 'fill', paint: { 'fill-color': css(color) }, layout: {} });

export const patternPart = (image: string): Part => ({ kind: 'pattern', role: 'fill', paint: { 'fill-pattern': image }, layout: {} });

export interface Stroke {
  color: Rgba;
  /** CSS pixels. */
  width: number;
  /** In line widths, as MapLibre counts them. */
  dash?: number[];
  cap?: 'butt' | 'round' | 'square';
  join?: 'bevel' | 'round' | 'miter';
  /** CSS pixels, positive to the right of the line direction. */
  offset?: number;
}

export const linePart = (stroke: Stroke, role: PartRole): Part => ({
  kind: 'line',
  role,
  paint: { 'line-color': css(stroke.color), 'line-width': stroke.width, ...(stroke.offset ? { 'line-offset': stroke.offset } : {}) },
  layout: { 'line-join': stroke.join ?? 'round' },
  fixed: {
    layout: { 'line-cap': stroke.cap ?? (stroke.dash ? 'butt' : 'round') },
    ...(stroke.dash ? { paint: { 'line-dasharray': stroke.dash } } : {}),
  },
});

export interface Circle {
  color: Rgba | null;
  /** CSS pixels. */
  radius: number;
  stroke?: { color: Rgba; width: number } | null;
  /** CSS pixels, y down. */
  translate?: [number, number];
}

export const circlePart = (circle: Circle): Part => ({
  kind: 'circle',
  role: 'marker',
  paint: {
    'circle-color': css(circle.color ?? TRANSPARENT),
    // ArcGIS centers the outline on the edge; MapLibre draws it outside the radius.
    'circle-radius': Math.max(0, circle.radius - (circle.stroke?.width ?? 0) / 2),
    'circle-stroke-color': css(circle.stroke?.color ?? TRANSPARENT),
    'circle-stroke-width': circle.stroke?.width ?? 0,
  },
  layout: {},
  ...(circle.translate && (circle.translate[0] || circle.translate[1]) ? { fixed: { paint: { 'circle-translate': circle.translate } } } : {}),
  size: circle.radius * 2,
});

export interface Icon {
  image: string;
  /** CSS pixels the icon takes, for size visual variables. */
  size: number;
  /** Degrees clockwise. */
  rotate?: number;
  /** CSS pixels, y down. */
  offset?: [number, number];
  /** Placed along lines: every `spacing` pixels, or once at the middle without it. */
  alongLine?: { spacing?: number; rotate: boolean };
}

export const iconPart = (icon: Icon): Part => ({
  kind: 'icon',
  role: 'marker',
  paint: {},
  layout: { 'icon-image': icon.image, 'icon-rotate': icon.rotate ?? 0, 'icon-offset': icon.offset ?? [0, 0] },
  fixed: {
    layout: icon.alongLine
      ? {
          ...(icon.alongLine.spacing ? { 'symbol-placement': 'line', 'symbol-spacing': Math.max(1, icon.alongLine.spacing) } : { 'symbol-placement': 'line-center' }),
          'icon-rotation-alignment': icon.alongLine.rotate ? 'map' : 'viewport',
          'icon-allow-overlap': true,
        }
      : { 'icon-allow-overlap': true, 'icon-ignore-placement': true },
  },
  size: icon.size,
});

export interface Text {
  text: string;
  font: string[];
  color: Rgba;
  /** CSS pixels. */
  size: number;
  halo?: { color: Rgba; width: number } | null;
  /** CSS pixels, y down. */
  offset?: [number, number];
  rotate?: number;
  justify?: 'left' | 'center' | 'right';
}

/** A text's paint and layout, without its `text-field`. */
export const textProperties = (text: Omit<Text, 'text'>): { paint: Record<string, Constant>; layout: Record<string, Constant> } => ({
  paint: { 'text-color': css(text.color), 'text-halo-color': css(text.halo?.color ?? TRANSPARENT), 'text-halo-width': text.halo?.width ?? 0 },
  layout: {
    'text-font': text.font,
    'text-size': text.size,
    'text-offset': text.offset ? [round(text.offset[0] / text.size), round(text.offset[1] / text.size)] : [0, 0],
    'text-rotate': text.rotate ?? 0,
    'text-justify': text.justify ?? 'center',
  },
});

export const textPart = (text: Text): Part => {
  const { paint, layout } = textProperties(text);
  return { kind: 'text', role: 'text', paint, layout: { 'text-field': text.text, ...layout }, fixed: { layout: { 'text-allow-overlap': true } } };
};
