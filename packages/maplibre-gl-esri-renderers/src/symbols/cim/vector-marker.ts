import type { Context } from '../../core/context';
import { pt } from '../../core/units';
import { geometryLines } from '../../images/esri-geometry';
import type { Point, Shape } from '../../images/raster';
import type { CIMMarkerGraphic, CIMSymbolLayer } from '../../types/cim';
import { enabledLayers, layerColor } from './layers';

const graphicShapes = (graphic: CIMMarkerGraphic, toPixels: (point: Point) => Point, context: Context): Shape[] => {
  if (!graphic.geometry) return [];
  if (graphic.textString !== undefined) context.warn('Text in vector markers is not drawn.');
  const lines = geometryLines(graphic.geometry);
  const rings = lines.rings.map((ring) => ring.map(toPixels));
  const paths = lines.paths.map((path) => path.map(toPixels));
  if (graphic.geometry.x !== undefined) context.warn('Point graphics in vector markers are not drawn.');
  return enabledLayers(graphic.symbol).flatMap((layer): Shape[] => {
    const color = layerColor(layer);
    if (!color) return [];
    if (layer.type === 'CIMSolidFill' && rings.length) return [{ rings, fill: color }];
    if (layer.type === 'CIMSolidStroke') return [{ rings, paths, stroke: { color, width: pt(layer.width ?? 1) } }];
    context.warn(`${layer.type} in vector markers is not drawn.`);
    return [];
  });
};

/** A vector marker's graphics in CSS pixels around its anchor (y down), `size` points tall. */
export const vectorMarkerShapes = (layer: CIMSymbolLayer, context: Context): Shape[] => {
  const frame = layer.frame ?? { xmin: 0, ymin: 0, xmax: 0, ymax: 0 };
  const frameHeight = frame.ymax - frame.ymin;
  const frameWidth = frame.xmax - frame.xmin;
  const scale = frameHeight > 0 ? pt(layer.size ?? 10) / frameHeight : 1;
  const center: Point = [(frame.xmin + frame.xmax) / 2, (frame.ymin + frame.ymax) / 2];
  const anchor = layer.anchorPoint ?? { x: 0, y: 0 };
  const anchorFrame: Point = layer.anchorPointUnits === 'Absolute' ? [pt(anchor.x) / scale, pt(anchor.y) / scale] : [anchor.x * frameWidth, anchor.y * frameHeight];
  const toPixels = ([x, y]: Point): Point => [(x - center[0] - anchorFrame[0]) * scale, -(y - center[1] - anchorFrame[1]) * scale];
  return (layer.markerGraphics ?? []).flatMap((graphic) => graphicShapes(graphic, toPixels, context));
};
