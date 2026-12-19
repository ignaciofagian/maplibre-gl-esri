import { fromEsriColor, isVisible } from '../../core/color';
import type { Context } from '../../core/context';
import type { Part } from '../../core/part';
import { pt } from '../../core/units';
import { hatchImage, type Hatch } from '../../images/hatch';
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

export const hatchPart = (hatch: Hatch, context: Context): Part => {
  const key = `hatch:${hatch.angles.join(',')}:${hatch.separation}:${hatch.width}:${hatch.color.join(',')}`;
  return patternPart(context.images.add(key, (id) => hatchImage(id, hatch)));
};

export const simpleFillSymbol = (symbol: SimpleFillSymbol, context: Context): Part[] => {
  const color = fromEsriColor(symbol.color);
  const style = symbol.style ?? 'esriSFSSolid';
  const angles = HATCH_ANGLES[style];
  const fill: Part[] = !isVisible(color) || style === 'esriSFSNull' ? [] : angles ? [hatchPart({ angles, separation: HATCH_SEPARATION, width: HATCH_WIDTH, color }, context)] : [fillPart(color)];
  return [...fill, ...lineParts(symbol.outline, 'outline')];
};

export const pictureFillSymbol = (symbol: PictureFillSymbol, context: Context): Part[] => {
  const width = pt(symbol.width ?? 0) * (symbol.xscale ?? 1);
  const image = pictureImage(symbol, width ? { width } : {}, context);
  return [...(image ? [patternPart(image)] : []), ...lineParts(symbol.outline, 'outline')];
};
