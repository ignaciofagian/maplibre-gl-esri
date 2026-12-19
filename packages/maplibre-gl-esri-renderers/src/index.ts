export { drawingInfoToStyle, layerToStyle, type EsriStyle, type StyleOptions } from './convert';
export { addStyleImages, type ImageTarget } from './map';
export { legend } from './legend';
export { swatchToSvg } from './legend/svg';
export type {
  Legend,
  LegendEntry,
  LegendGeometry,
  LegendGroup,
  LegendItem,
  LegendOptions,
  LegendRamp,
  LegendRampStop,
  LegendSizes,
  LegendText,
  Swatch,
  SwatchPaint,
  SwatchShape,
  SwatchStroke,
} from './legend/types';
export { sqlToFilter } from './expressions/sql';
export { defaultTextFont, type FontSpec, type TextFontResolver } from './core/context';
export { scaleToZoom } from './core/units';
export type { StyleImage } from './images/style-image';
export { esriHatchImage } from './symbols/esri/fill';
export type { Rgba } from './core/color';
export type * from './types/esri';
export type * from './types/cim';
