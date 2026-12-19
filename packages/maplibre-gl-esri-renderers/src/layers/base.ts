import type { FilterSpecification, LayerSpecification } from '@maplibre/maplibre-gl-style-spec';
import type { StyleValue } from '../core/expression';

/** What every layer of one ArcGIS layer shares. */
export interface LayerBase {
  /** Prefix of the layer ids. */
  id: string;
  source: string;
  sourceLayer?: string;
  minzoom?: number;
  maxzoom?: number;
  /** The layer's definition expression, as a filter. */
  filter?: FilterSpecification;
  /** 0–1, from the layer transparency. */
  opacity: number;
}

export type LayerType = 'fill' | 'line' | 'circle' | 'symbol' | 'heatmap';

export interface LayerContent {
  id: string;
  type: LayerType;
  paint: Record<string, StyleValue>;
  layout: Record<string, StyleValue>;
  filter?: FilterSpecification | null;
  minzoom?: number;
  maxzoom?: number;
}

const OPACITY: Record<LayerType, string[]> = {
  fill: ['fill-opacity'],
  line: ['line-opacity'],
  circle: ['circle-opacity', 'circle-stroke-opacity'],
  symbol: ['icon-opacity', 'text-opacity'],
  heatmap: ['heatmap-opacity'],
};

export const opacityProperties = (type: LayerType, layout: Record<string, StyleValue>): string[] =>
  OPACITY[type].filter((name) => type !== 'symbol' || (name === 'icon-opacity' ? 'icon-image' in layout : 'text-field' in layout));

/** A style layer, with the ArcGIS layer's source, scale range, definition and transparency. */
export const toLayer = (content: LayerContent, base: LayerBase): LayerSpecification => {
  const filters = [base.filter, content.filter].filter((filter): filter is FilterSpecification => Boolean(filter));
  const paint = { ...content.paint };
  if (base.opacity < 1) for (const name of opacityProperties(content.type, content.layout)) if (!(name in paint)) paint[name] = base.opacity;
  const minzoom = Math.max(base.minzoom ?? 0, content.minzoom ?? 0);
  const maxzoom = Math.min(base.maxzoom ?? 24, content.maxzoom ?? 24);
  return {
    id: content.id,
    type: content.type,
    source: base.source,
    ...(base.sourceLayer ? { 'source-layer': base.sourceLayer } : {}),
    ...(minzoom > 0 ? { minzoom } : {}),
    ...(maxzoom < 24 ? { maxzoom } : {}),
    ...(filters.length === 1 ? { filter: filters[0] } : filters.length > 1 ? { filter: ['all', ...filters] as FilterSpecification } : {}),
    ...(Object.keys(content.layout).length ? { layout: content.layout } : {}),
    paint,
  } as LayerSpecification;
};
