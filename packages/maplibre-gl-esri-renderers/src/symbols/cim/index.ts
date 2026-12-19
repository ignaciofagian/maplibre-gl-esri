import type { Context } from '../../core/context';
import type { Part } from '../../core/part';
import type { CIMSymbolLayer, CIMSymbolReference } from '../../types/cim';
import { gradientFill, hatchFill, pictureFill, solidFill } from './fill';
import { enabledLayers } from './layers';
import { markerParts, type Geometry } from './marker';
import { strokeParts } from './stroke';

type LayerConverter = (layer: CIMSymbolLayer, geometry: Geometry, context: Context) => Part[];

/** One converter per CIM symbol layer type: to support a new type, add it here. */
const LAYERS: Record<string, LayerConverter> = {
  CIMSolidFill: (layer) => solidFill(layer),
  CIMHatchFill: (layer, _geometry, context) => hatchFill(layer, context),
  CIMPictureFill: (layer, _geometry, context) => pictureFill(layer, context),
  CIMGradientFill: (layer, _geometry, context) => gradientFill(layer, context),
  CIMSolidStroke: (layer, geometry) => strokeParts(layer, geometry === 'polygon' ? 'outline' : 'stroke'),
  CIMVectorMarker: markerParts,
  CIMPictureMarker: markerParts,
  CIMCharacterMarker: markerParts,
};

const GEOMETRIES: Record<string, Geometry> = { CIMPolygonSymbol: 'polygon', CIMLineSymbol: 'line', CIMPointSymbol: 'point' };

export const cimSymbolParts = (reference: CIMSymbolReference, context: Context): Part[] => {
  const symbol = reference.symbol;
  const geometry = symbol && GEOMETRIES[symbol.type];
  if (!symbol || !geometry) {
    context.warn(`CIM symbol ${symbol?.type ?? '(empty)'} is not supported.`);
    return [];
  }
  if (reference.primitiveOverrides?.length) context.warn('CIM primitive overrides (attribute-driven symbol properties) are ignored.');
  if (reference.scaleDependentSizeVariation?.length) context.warn('CIM scale dependent sizes are ignored.');
  return enabledLayers(symbol).flatMap((layer) => {
    const convert = LAYERS[layer.type];
    if (convert) return convert(layer, geometry, context);
    context.warn(`CIM symbol layer ${layer.type} is not supported.`);
    return [];
  });
};
