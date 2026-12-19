import { fromEsriColor, isVisible } from '../../core/color';
import type { Part, PartRole } from '../../core/part';
import { pt } from '../../core/units';
import type { SimpleLineSymbol } from '../../types/esri';
import { linePart } from '../parts';

/** Esri dash styles in line widths, as ArcGIS draws them with butt caps. */
const DASHES: Record<string, number[]> = {
  esriSLSDash: [4, 3],
  esriSLSDot: [1, 3],
  esriSLSDashDot: [4, 3, 1, 3],
  esriSLSDashDotDot: [8, 3, 1, 3, 1, 3],
  esriSLSLongDash: [8, 3],
  esriSLSLongDashDot: [8, 3, 1, 3],
  esriSLSShortDash: [4, 1],
  esriSLSShortDashDot: [4, 1, 1, 1],
  esriSLSShortDashDotDot: [4, 1, 1, 1, 1, 1],
  esriSLSShortDot: [1, 1],
};

export const lineParts = (symbol: SimpleLineSymbol | null | undefined, role: PartRole): Part[] => {
  const color = fromEsriColor(symbol?.color);
  if (!symbol || symbol.style === 'esriSLSNull' || !isVisible(color) || (symbol.width ?? 1) <= 0) return [];
  const dash = DASHES[symbol.style ?? ''];
  return [linePart({ color, width: Math.max(0.5, pt(symbol.width ?? 1)), ...(dash ? { dash } : {}) }, role)];
};

export const simpleLineSymbol = (symbol: SimpleLineSymbol): Part[] => lineParts(symbol, 'stroke');
