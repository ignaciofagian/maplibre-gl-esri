import { fromEsriColor, isVisible, type Rgba } from '../../core/color';
import type { Context } from '../../core/context';
import type { Part } from '../../core/part';
import { pt } from '../../core/units';
import { hatchImage, type Hatch } from '../../images/hatch';
import type { StyleImage } from '../../images/style-image';
import type { PictureFillSymbol, SimpleFillSymbol } from '../../types/esri';
import { fillPart, patternPart } from '../parts';
import { pictureImage } from './picture';
import { lineParts } from './line';

/** Hatch directions, degrees counter-clockwise: as in ArcGIS, forward is "\" and backward "/". */
const HATCH_ANGLES: Record<string, number[]> = {
  esriSFSHorizontal: [0],
  esriSFSVertical: [90],
  esriSFSForwardDiagonal: [135],
  esriSFSBackwardDiagonal: [45],
  esriSFSCross: [0, 90],
  esriSFSDiagonalCross: [45, 135],
};

// As a MapServer image draws them: a line every 4 px, almost 3 px thick.
const HATCH_SEPARATION = 4;
const HATCH_WIDTH = 2.75;

/** The lines of an Esri fill style in `color`; null for a solid, empty or unknown style. */
const esriHatch = (style: string, color: Rgba): Hatch | null => {
  const angles = HATCH_ANGLES[style];
  return angles ? { angles, separation: HATCH_SEPARATION, width: HATCH_WIDTH, color } : null;
};

/**
 * The pattern image of an Esri hatch (`esriSFSBackwardDiagonal`, …) in
 * `color`, as this package draws its fills; null for a solid, empty or unknown style.
 */
export const esriHatchImage = (id: string, style: string, color: Rgba): StyleImage | null => {
  const hatch = esriHatch(style, color);
  return hatch && hatchImage(id, hatch);
};

export const hatchPart = (hatch: Hatch, context: Context): Part => {
  const key = `hatch:${hatch.angles.join(',')}:${hatch.separation}:${hatch.width}:${hatch.color.join(',')}`;
  return patternPart(context.images.add(key, (id) => hatchImage(id, hatch)));
};

export const simpleFillSymbol = (symbol: SimpleFillSymbol, context: Context): Part[] => {
  const color = fromEsriColor(symbol.color);
  const style = symbol.style ?? 'esriSFSSolid';
  const hatch = isVisible(color) ? esriHatch(style, color) : null;
  const fill: Part[] = !isVisible(color) || style === 'esriSFSNull' ? [] : hatch ? [hatchPart(hatch, context)] : [fillPart(color)];
  return [...fill, ...lineParts(symbol.outline, 'outline')];
};

export const pictureFillSymbol = (symbol: PictureFillSymbol, context: Context): Part[] => {
  const width = pt(symbol.width ?? 0) * (symbol.xscale ?? 1);
  const image = pictureImage(symbol, width ? { width } : {}, context);
  return [...(image ? [patternPart(image)] : []), ...lineParts(symbol.outline, 'outline')];
};
