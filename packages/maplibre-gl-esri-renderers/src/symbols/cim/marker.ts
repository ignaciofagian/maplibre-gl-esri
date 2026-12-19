import type { Context } from '../../core/context';
import type { Part } from '../../core/part';
import { pt } from '../../core/units';
import { iconImage, tileImage } from '../../images/icon';
import type { Shape } from '../../images/raster';
import type { CIMSymbolLayer } from '../../types/cim';
import { pictureImage } from '../esri/picture';
import { iconPart, patternPart, type Icon } from '../parts';
import { symbolColor } from './layers';
import { vectorMarkerShapes } from './vector-marker';

export type Geometry = 'point' | 'line' | 'polygon';

const rotation = (layer: CIMSymbolLayer): number => (layer.rotateClockwise ? 1 : -1) * (layer.rotation ?? 0);

const LINE_PLACEMENTS = /^CIMMarkerPlacement(AlongLine\w*|OnLine)$/;

const placementOf = (layer: CIMSymbolLayer, geometry: Geometry, context: Context): Pick<Icon, 'alongLine'> => {
  const placement = layer.markerPlacement;
  if (geometry !== 'line' || !placement) return {};
  if (!LINE_PLACEMENTS.test(placement.type)) context.warn(`Marker placement ${placement.type} drawn along the line.`);
  const spacing = placement.placementTemplate?.[0];
  return { alongLine: { ...(placement.type === 'CIMMarkerPlacementOnLine' || !spacing ? {} : { spacing: pt(spacing) }), rotate: placement.angleToLine !== false } };
};

const shapesOf = (layer: CIMSymbolLayer, context: Context): Shape[] | null => {
  if (layer.type === 'CIMVectorMarker') return vectorMarkerShapes(layer, context);
  if (layer.type === 'CIMCharacterMarker') {
    context.warn('Character (font) markers are drawn as circles in their color.');
    const radius = pt(layer.size ?? 8) / 2;
    const color = symbolColor(layer.symbol) ?? [0, 0, 0, 1];
    return [{ rings: [Array.from({ length: 24 }, (_, i) => [radius * Math.cos((i * Math.PI) / 12), radius * Math.sin((i * Math.PI) / 12)] as const)], fill: color }];
  }
  return null;
};

export const markerParts = (layer: CIMSymbolLayer, geometry: Geometry, context: Context): Part[] => {
  const size = pt(layer.size ?? 8);
  const insidePolygon = geometry === 'polygon' && layer.markerPlacement?.type === 'CIMMarkerPlacementInsidePolygon';
  if (layer.type === 'CIMPictureMarker') {
    const image = pictureImage({ url: layer.url }, { height: size }, context);
    if (!image) return [];
    if (insidePolygon) return [patternPart(image)];
    if (layer.tintColor && JSON.stringify(layer.tintColor) !== JSON.stringify([255, 255, 255, 255])) context.warn('Picture marker tints are ignored.');
    return [iconPart({ image, size, rotate: rotation(layer), offset: [pt(layer.offsetX), -pt(layer.offsetY)], ...placementOf(layer, geometry, context) })];
  }
  const shapes = shapesOf(layer, context);
  if (!shapes) {
    context.warn(`Marker layer ${layer.type} is not supported.`);
    return [];
  }
  const key = `cim-marker:${JSON.stringify(layer)}`;
  if (insidePolygon) {
    const placement = layer.markerPlacement!;
    if (placement.gridType === 'Random') context.warn('Random marker fills are drawn as a regular grid.');
    const image = context.images.add(`${key}:tile`, (id) => tileImage(id, pt(placement.stepX ?? 10), pt(placement.stepY ?? 10), shapes));
    return [patternPart(image)];
  }
  if (shapes.length === 0) return [];
  return [iconPart({ image: context.images.add(key, (id) => iconImage(id, shapes)), size, rotate: rotation(layer), offset: [pt(layer.offsetX), -pt(layer.offsetY)], ...placementOf(layer, geometry, context) })];
};
