import type { FilterSpecification, LayerSpecification } from '@maplibre/maplibre-gl-style-spec';
import { createContext, type TextFontResolver } from './core/context';
import { zoomRange } from './core/units';
import { sqlToFilter } from './expressions/sql';
import type { StyleImage } from './images/style-image';
import { labelLayers } from './labels';
import { toLayer, type LayerBase } from './layers/base';
import { rendererLayers } from './renderers';
import type { EsriDrawingInfo, EsriLayerInfo } from './types/esri';

export interface StyleOptions {
  /** The MapLibre source with the features. */
  source: string;
  /** For a vector tile source, its source layer. */
  sourceLayer?: string;
  /** Prefix of the ids of the layers and images. */
  id: string;
  /** Draw the label classes (default true). */
  labels?: boolean;
  /** `text-font` for an ArcGIS font; by default `<family> <Regular|Bold|Italic|Bold Italic>`. */
  textFont?: TextFontResolver;
}

export interface EsriStyle {
  /** Style layers in drawing order: renderer layers, then labels. */
  layers: LayerSpecification[];
  /** Images the layers use: add them before the layers (see `addStyleImages`). */
  images: StyleImage[];
  /** What was drawn approximately or left out, for logging. */
  warnings: string[];
}

interface Scope {
  minzoom?: number;
  maxzoom?: number;
  filter?: FilterSpecification;
}

const convert = (drawingInfo: EsriDrawingInfo, options: StyleOptions, scope: Scope): EsriStyle => {
  const { context, warnings } = createContext(options.id, options.textFont);
  const transparency = Math.min(100, Math.max(0, drawingInfo.transparency ?? 0));
  const base: LayerBase = {
    id: options.id,
    source: options.source,
    ...(options.sourceLayer ? { sourceLayer: options.sourceLayer } : {}),
    ...scope,
    opacity: 1 - transparency / 100,
  };
  const contents = [
    ...(drawingInfo.renderer ? rendererLayers(drawingInfo.renderer, base, context) : []),
    ...(options.labels !== false && drawingInfo.showLabels !== false && drawingInfo.labelingInfo ? labelLayers(drawingInfo.labelingInfo, options.id, context) : []),
  ];
  return { layers: contents.map((content) => toLayer(content, base)), images: context.images.images, warnings: [...warnings] };
};

/** The MapLibre layers and images that draw a layer's `drawingInfo` (renderer, transparency, labels). */
export const drawingInfoToStyle = (drawingInfo: EsriDrawingInfo, options: StyleOptions): EsriStyle => convert(drawingInfo, options, {});

/**
 * Like `drawingInfoToStyle`, from a whole layer resource (`<layer>?f=json`):
 * also applies its scale range and definition expression.
 */
export const layerToStyle = (layer: EsriLayerInfo, options: StyleOptions): EsriStyle => {
  let filter: FilterSpecification | undefined;
  let invalid: string | null = null;
  if (layer.definitionExpression) {
    try {
      filter = sqlToFilter(layer.definitionExpression);
    } catch (error) {
      invalid = `Definition expression not applied: ${(error as Error).message}.`;
    }
  }
  const style = convert(layer.drawingInfo ?? {}, options, { ...zoomRange(layer.minScale, layer.maxScale), ...(filter ? { filter } : {}) });
  return invalid ? { ...style, warnings: [invalid, ...style.warnings] } : style;
};
