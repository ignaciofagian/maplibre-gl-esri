import { fromCimColor, type Rgba } from '../../core/color';
import type { Context } from '../../core/context';
import type { Part } from '../../core/part';
import { pt } from '../../core/units';
import { snapAngle } from '../../images/hatch';
import type { CIMSymbolLayer } from '../../types/cim';
import { hatchPart } from '../esri/fill';
import { pictureImage } from '../esri/picture';
import { fillPart, patternPart } from '../parts';
import { enabledLayers, layerColor } from './layers';

export const solidFill = (layer: CIMSymbolLayer): Part[] => {
  const color = layerColor(layer);
  return color ? [fillPart(color)] : [];
};

export const hatchFill = (layer: CIMSymbolLayer, context: Context): Part[] => {
  const stroke = enabledLayers(layer.lineSymbol).find((candidate) => candidate.type === 'CIMSolidStroke');
  const color = stroke && layerColor(stroke);
  if (!stroke || !color) return [];
  const rotation = layer.rotation ?? 0;
  if (snapAngle(rotation) !== ((rotation % 180) + 180) % 180) context.warn(`Hatch rotation ${rotation}° drawn at the nearest 45°.`);
  return [hatchPart({ angles: [rotation], separation: Math.max(1, pt(layer.separation ?? 5)), width: Math.max(0.5, pt(stroke.width ?? 1)), color }, context)];
};

export const pictureFill = (layer: CIMSymbolLayer, context: Context): Part[] => {
  const image = pictureImage({ url: layer.url }, layer.size ? { height: pt(layer.size) } : {}, context);
  return image ? [patternPart(image)] : [];
};

const mix = (a: Rgba, b: Rgba): Rgba => [Math.round((a[0] + b[0]) / 2), Math.round((a[1] + b[1]) / 2), Math.round((a[2] + b[2]) / 2), (a[3] + b[3]) / 2];

export const gradientFill = (layer: CIMSymbolLayer, context: Context): Part[] => {
  const ramp = layer.colorRamp;
  const from = fromCimColor(ramp?.fromColor ?? ramp?.colorRamps?.[0]?.fromColor);
  const to = fromCimColor(ramp?.toColor ?? ramp?.colorRamps?.at(-1)?.toColor);
  context.warn('Gradient fills are drawn in their middle color.');
  const color = from && to ? mix(from, to) : (from ?? to);
  return color ? [fillPart(color)] : [];
};
