import { fromCimColor, isVisible, type Rgba } from '../../core/color';
import type { CIMSymbol, CIMSymbolLayer } from '../../types/cim';

// CIM 1.x layers (older services) and the layer a solid pattern of theirs is today.
const LEGACY: Record<string, string> = { CIMFill: 'CIMSolidFill', CIMFilledStroke: 'CIMSolidStroke' };

/** A CIM 1.x fill or stroke with a solid pattern, as its current layer; anything else as it is. */
const currentLayer = (layer: CIMSymbolLayer): CIMSymbolLayer => {
  const type = LEGACY[layer.type];
  return type && layer.pattern?.type === 'CIMSolidPattern' ? { ...layer, type, color: layer.pattern.color ?? null } : layer;
};

/** A symbol's enabled layers, bottom first (CIM lists them top first). */
export const enabledLayers = (symbol: CIMSymbol | undefined): CIMSymbolLayer[] =>
  (symbol?.symbolLayers ?? []).filter((layer) => layer.enable !== false).map(currentLayer).reverse();

export const layerColor = (layer: CIMSymbolLayer): Rgba | null => {
  const color = fromCimColor(layer.color);
  return isVisible(color) ? color : null;
};

/** The color a symbol paints with: its top-most solid fill, or else its top-most stroke. */
export const symbolColor = (symbol: CIMSymbol | undefined): Rgba | null => {
  const layers = enabledLayers(symbol).reverse();
  const layer = layers.find((candidate) => candidate.type === 'CIMSolidFill') ?? layers.find((candidate) => candidate.type === 'CIMSolidStroke');
  return layer ? layerColor(layer) : null;
};
