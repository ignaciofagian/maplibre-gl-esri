import type { CIMColor } from '../types/cim';
import type { EsriColor } from '../types/esri';

/** Red, green and blue 0–255; alpha 0–1. */
export type Rgba = readonly [number, number, number, number];

export const fromEsriColor = (color: EsriColor | null | undefined): Rgba | null => {
  if (!Array.isArray(color) || color.length < 3) return null;
  const [r = 0, g = 0, b = 0, a = 255] = color;
  return [r, g, b, a / 255];
};

const hsvToRgb = (h: number, s: number, v: number): [number, number, number] => {
  const f = (n: number) => {
    const k = (n + h / 60) % 6;
    return Math.round(v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1))) * 255);
  };
  return [f(5), f(3), f(1)];
};

const CIM_MODELS: Record<string, (values: number[]) => [number, number, number]> = {
  CIMRGBColor: ([r = 0, g = 0, b = 0]) => [r, g, b],
  CIMHSVColor: ([h = 0, s = 0, v = 0]) => hsvToRgb(h, s / 100, v / 100),
  CIMGrayColor: ([level = 0]) => [level, level, level],
  CIMCMYKColor: ([c = 0, m = 0, y = 0, k = 0]) => [c, m, y].map((value) => Math.round(255 * (1 - value / 100) * (1 - k / 100))) as [number, number, number],
};

/** A CIM color, as an array (alpha 0–255) or as a color object (alpha 0–100). */
export const fromCimColor = (color: CIMColor | null | undefined): Rgba | null => {
  if (Array.isArray(color)) return fromEsriColor(color);
  const model = color && CIM_MODELS[color.type];
  if (!color || !model) return null;
  const channels = color.type === 'CIMCMYKColor' ? 4 : color.type === 'CIMGrayColor' ? 1 : 3;
  const alpha = color.values[channels] ?? 100;
  return [...model(color.values), alpha / 100];
};

export const isVisible = (color: Rgba | null): color is Rgba => color !== null && color[3] > 0;

export const css = ([r, g, b, a]: Rgba): string => `rgba(${r}, ${g}, ${b}, ${Math.round(a * 1000) / 1000})`;

export const TRANSPARENT: Rgba = [0, 0, 0, 0];
