import type { Part, PartRole } from '../../core/part';
import { pt, round } from '../../core/units';
import type { CIMSymbolLayer } from '../../types/cim';
import { linePart } from '../parts';
import { layerColor } from './layers';

const CAPS = { Butt: 'butt', Round: 'round', Square: 'square' } as const;
const JOINS = { Bevel: 'bevel', Round: 'round', Miter: 'miter' } as const;

export const strokeParts = (layer: CIMSymbolLayer, role: PartRole): Part[] => {
  const polygon = role === 'outline';
  const color = layerColor(layer);
  const widthPoints = layer.width ?? 1;
  if (!color || widthPoints <= 0) return [];
  const template = layer.effects?.find((effect) => effect.type === 'CIMGeometricEffectDashes')?.dashTemplate;
  const offset = layer.effects?.find((effect) => effect.type === 'CIMGeometricEffectOffset')?.offset;
  return [
    linePart(
      {
        color,
        width: Math.max(0.5, pt(widthPoints)),
        ...(template?.length ? { dash: template.map((length) => round(Math.max(length, 0.01) / widthPoints, 2)) } : {}),
        ...(layer.capStyle ? { cap: CAPS[layer.capStyle] } : {}),
        ...(layer.joinStyle ? { join: JOINS[layer.joinStyle] } : {}),
        // ArcGIS offsets lines to the left and polygons outwards; MapLibre offsets to the right, outwards on GeoJSON rings.
        ...(offset ? { offset: polygon ? pt(offset) : -pt(offset) } : {}),
      },
      role,
    ),
  ];
};
