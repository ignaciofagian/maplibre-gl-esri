import type { Context } from '../core/context';
import type { Part } from '../core/part';
import type { RendererSymbol } from '../types/esri';
import { cimSymbolParts } from './cim';
import { esriSymbolParts } from './esri';

/** The parts that draw a renderer symbol, simple or CIM, bottom first. */
export const symbolParts = (symbol: RendererSymbol | null | undefined, context: Context): Part[] => {
  if (!symbol) return [];
  return symbol.type === 'CIMSymbolReference' ? cimSymbolParts(symbol, context) : esriSymbolParts(symbol, context);
};
