/** Points to CSS pixels (ArcGIS draws at 96 dpi). */
export const pt = (points: number | undefined): number => round(((points ?? 0) * 4) / 3);

export const round = (value: number, decimals = 3): number => {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
};

// Scale of MapLibre's zoom 0 (512 px tiles): ArcGIS' LOD 0 at 256 px, halved.
const ZOOM_0_SCALE = 295828763.7957775;

/** The MapLibre zoom at which a map shows an ArcGIS scale denominator. */
export const scaleToZoom = (scale: number): number => round(Math.log2(ZOOM_0_SCALE / scale), 2);

/** The `minzoom` / `maxzoom` of an ArcGIS scale range (0 means unbounded). */
export const zoomRange = (minScale?: number, maxScale?: number): { minzoom?: number; maxzoom?: number } => ({
  ...(minScale ? { minzoom: Math.max(0, scaleToZoom(minScale)) } : {}),
  ...(maxScale ? { maxzoom: Math.min(24, scaleToZoom(maxScale)) } : {}),
});
