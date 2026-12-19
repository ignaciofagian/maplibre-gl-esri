import { css, fromEsriColor } from '../core/color';
import type { Context } from '../core/context';
import { expression, type Expression, type StyleValue } from '../core/expression';
import { pt, scaleToZoom } from '../core/units';
import type { Classifier } from '../renderers/classifier';
import { numericValue } from '../renderers/value';
import type { ColorInfo, OpacityInfo, RotationInfo, SizeInfo, VisualVariable, VisualVariableStop } from '../types/esri';
import { opacityProperties } from './base';
import { classProperty, type ClassifiedLayer } from './classified';

export const VIEW_SCALE = /^\s*\$view\.scale\s*$/i;

const interpolate = (input: Expression, stops: Array<[number, StyleValue]>): StyleValue => {
  const sorted = [...stops].sort(([a], [b]) => a - b);
  if (sorted.length === 1) return sorted[0]![1];
  return expression('interpolate', ['linear'], input, ...sorted.flat());
};

/** A size in pixels, possibly by zoom; `map` turns a size into the property's value (zoom must stay outermost). */
type Size = { byZoom: Array<[number, StyleValue]> } | { value: StyleValue };

const sizeValue = (size: Size, map: (size: StyleValue) => StyleValue): StyleValue =>
  'byZoom' in size ? interpolate(expression('zoom'), size.byZoom.map(([zoom, value]) => [zoom, map(value)])) : map(size.value);

const scaleStops = (info: SizeInfo): Array<[number, number]> => (info.stops ?? []).map((stop) => [scaleToZoom(stop.value), pt(stop.size)]);

const sizeOf = (info: SizeInfo, context: Context): Size | null => {
  if (info.valueExpression && VIEW_SCALE.test(info.valueExpression)) return { byZoom: scaleStops(info) };
  const value = numericValue(info, context);
  if (!value) return null;
  if (info.stops?.length) return { value: interpolate(value, info.stops.map((stop) => [stop.value, pt(stop.size)])) };
  const { minDataValue = 0, maxDataValue = 1, minSize, maxSize } = info;
  if (typeof minSize === 'number' && typeof maxSize === 'number') return { value: interpolate(value, [[minDataValue, pt(minSize)], [maxDataValue, pt(maxSize)]]) };
  if (typeof minSize === 'object' && typeof maxSize === 'object') {
    const low = new Map(scaleStops(minSize));
    const high = new Map(scaleStops(maxSize));
    const zooms = [...new Set([...low.keys(), ...high.keys()])];
    return { byZoom: zooms.map((zoom) => [zoom, interpolate(value, [[minDataValue, low.get(zoom) ?? [...low.values()][0]!], [maxDataValue, high.get(zoom) ?? [...high.values()][0]!]])]) };
  }
  context.warn('A size visual variable without stops or sizes is ignored.');
  return null;
};

const applySize = (info: SizeInfo, layers: ClassifiedLayer[], classifier: Classifier, context: Context): void => {
  if (info.valueUnit && info.valueUnit !== 'unknown') context.warn(`Sizes in real-world units (${info.valueUnit}) are drawn as pixels.`);
  const size = sizeOf(info, context);
  if (!size) return;
  for (const { group, content } of layers) {
    if (info.target === 'outline') {
      if (group.role === 'outline') content.paint['line-width'] = sizeValue(size, (value) => value);
      continue;
    }
    if (group.kind === 'circle') content.paint['circle-radius'] = sizeValue(size, (value) => expression('/', value, 2));
    else if (group.kind === 'line' && group.role === 'stroke') content.paint['line-width'] = sizeValue(size, (value) => value);
    else if (group.kind === 'icon') {
      const base = classProperty(classifier, group.parts.map((part) => part?.size ?? 1));
      content.layout['icon-size'] = sizeValue(size, (value) => expression('/', value, base));
    }
  }
};

const COLOR_TARGETS: Partial<Record<string, string>> = { 'fill|fill': 'fill-color', 'line|stroke': 'line-color', 'circle|marker': 'circle-color' };

const applyColor = (info: ColorInfo, layers: ClassifiedLayer[], context: Context): void => {
  const value = numericValue(info, context);
  const stops = (info.stops ?? []).flatMap((stop): Array<[number, StyleValue]> => {
    const color = fromEsriColor(stop.color);
    return color ? [[stop.value, css(color)]] : [];
  });
  if (!value || stops.length === 0) return;
  for (const { group, content } of layers) {
    const target = COLOR_TARGETS[`${group.kind}|${group.role}`];
    if (target) content.paint[target] = interpolate(value, stops);
    else if (group.kind === 'icon' || group.kind === 'pattern') context.warn('Color visual variables do not tint icons or patterns.');
  }
};

export const opacityOfStop = (info: OpacityInfo, stop: VisualVariableStop): number =>
  info.type === 'transparencyInfo' ? 1 - (stop.transparency ?? 0) / 100 : (stop.opacity ?? 1);

const applyOpacity = (info: OpacityInfo, layers: ClassifiedLayer[], layerOpacity: number, context: Context): void => {
  const value = numericValue(info, context);
  if (!value || !info.stops?.length) return;
  const opacity = interpolate(value, info.stops.map((stop) => [stop.value, opacityOfStop(info, stop)]));
  for (const { content } of layers) {
    for (const name of opacityProperties(content.type, content.layout)) content.paint[name] = layerOpacity < 1 ? expression('*', layerOpacity, opacity) : opacity;
  }
};

const applyRotation = (info: RotationInfo, layers: ClassifiedLayer[], context: Context): void => {
  const value = numericValue(info, context);
  if (!value) return;
  // Geographic: clockwise from north, as MapLibre rotates; arithmetic: counter-clockwise from east.
  const rotate = info.rotationType === 'arithmetic' ? expression('-', 90, value) : value;
  for (const { group, content } of layers) {
    if (group.kind !== 'icon') continue;
    const own = content.layout['icon-rotate'];
    content.layout['icon-rotate'] = own === 0 || own === undefined ? rotate : expression('+', rotate, own);
    content.layout['icon-rotation-alignment'] = 'map';
  }
};

/** Overrides the classes' values with the renderer's visual variables. */
export const applyVisualVariables = (variables: VisualVariable[], layers: ClassifiedLayer[], classifier: Classifier, layerOpacity: number, context: Context): void => {
  for (const variable of variables) {
    switch (variable.type) {
      case 'sizeInfo':
        applySize(variable, layers, classifier, context);
        break;
      case 'colorInfo':
        applyColor(variable, layers, context);
        break;
      case 'opacityInfo':
      case 'transparencyInfo':
        applyOpacity(variable, layers, layerOpacity, context);
        break;
      case 'rotationInfo':
        applyRotation(variable, layers, context);
        break;
      default:
        context.warn(`Visual variable ${(variable as { type: string }).type} is not supported.`);
    }
  }
};
