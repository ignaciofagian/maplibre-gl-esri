import { css, fromEsriColor, TRANSPARENT } from '../core/color';
import { expression, get, toNumber } from '../core/expression';
import type { LayerContent } from '../layers/base';
import type { HeatmapRenderer } from '../types/esri';

// ArcGIS' kernel reaches about 2.4 blur radii.
const KERNEL_REACH = 2.4;

/** A heatmap layer: ArcGIS' kernel and density scale differ from MapLibre's, so the result is close, not identical. */
export const heatmapLayer = (renderer: HeatmapRenderer, id: string): LayerContent => {
  const stops = [...(renderer.colorStops ?? [])].sort((a, b) => a.ratio - b.ratio);
  // Interpolation needs strictly ascending inputs: repeated ratios keep their last color.
  const byRatio = new Map(stops.map((stop) => [Math.min(1, Math.max(0, stop.ratio)), css(fromEsriColor(stop.color) ?? TRANSPARENT)]));
  const colors = [...byRatio].flat();
  return {
    id: `${id}-heatmap`,
    type: 'heatmap',
    paint: {
      'heatmap-radius': Math.max(1, (renderer.blurRadius ?? 10) * KERNEL_REACH),
      ...(renderer.field ? { 'heatmap-weight': expression('max', 0, toNumber(get(renderer.field))) } : {}),
      ...(colors.length >= 4 ? { 'heatmap-color': expression('interpolate', ['linear'], expression('heatmap-density'), ...colors) } : {}),
    },
    layout: {},
  };
};
