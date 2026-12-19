import type { Context } from '../core/context';
import type { Part } from '../core/part';
import type { ClassSymbols, RendererSymbol } from '../types/esri';
import { symbolParts } from './index';

/** A symbol's parts and the scale denominators it draws between (0: unbounded). */
export interface ScaledParts {
  parts: Part[];
  minScale: number;
  maxScale: number;
}

const scaled = (symbol: RendererSymbol, context: Context): ScaledParts => ({
  parts: symbolParts(symbol, context),
  minScale: symbol.type === 'CIMSymbolReference' ? (symbol.minScale ?? 0) : 0,
  maxScale: symbol.type === 'CIMSymbolReference' ? (symbol.maxScale ?? 0) : 0,
});

/** A class's symbols in the order ArcGIS tries them: the primary one, then its alternates. */
export const scaledSymbolParts = ({ symbol, alternateSymbols = [] }: ClassSymbols, context: Context): ScaledParts[] =>
  [symbol, ...alternateSymbols].flatMap((candidate) => (candidate ? [scaled(candidate, context)] : []));

const drawsAt = ({ minScale, maxScale }: ScaledParts, scale: number): boolean => (!minScale || scale <= minScale) && (!maxScale || scale >= maxScale);

/** Which of a class's symbols draws at a scale: the first whose range holds it, -1 for none. */
export const symbolAt = (symbols: ScaledParts[], scale: number): number => symbols.findIndex((symbol) => drawsAt(symbol, scale));

/** The parts a class draws at a scale; null when no symbol's range holds it. */
export const partsAt = (symbols: ScaledParts[], scale: number): Part[] | null => symbols[symbolAt(symbols, scale)]?.parts ?? null;
