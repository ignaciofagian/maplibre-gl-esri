import type { Part } from '../core/part';
import { zoomRange } from '../core/units';
import type { Classifier, ScaledClassifier } from '../renderers/classifier';
import { symbolAt, type ScaledParts } from '../symbols/scaled';

/** The classes one set of layers draws, and the zooms it draws them at. */
export interface ScaleBand {
  /** Tells the bands' layer ids apart; empty for the classes drawn at every scale. */
  key: string;
  classifier: Classifier;
  zooms: { minzoom?: number; maxzoom?: number };
}

const limitsOf = (symbols: ScaledParts[]): number[] => symbols.flatMap(({ minScale, maxScale }) => [minScale, maxScale]).filter((scale) => scale > 0);

/** A scale between two scale denominators, the smaller scale first (Infinity and 0: unbounded). */
const scaleWithin = (smaller: number, larger: number): number => (smaller === Infinity ? larger * 2 : larger === 0 ? smaller / 2 : (smaller + larger) / 2);

/**
 * Splits a renderer's classes by scale. Classes whose symbol never changes share one band at
 * every zoom; the others get one band per range of scales where each draws one symbol, so
 * only they multiply layers. A class draws nothing in the band it has no symbol for.
 */
export const scaleBands = (classifier: ScaledClassifier): ScaleBand[] => {
  const slots = [...classifier.classes, classifier.fallback];
  const changing = slots.map((symbols) => limitsOf(symbols).length > 0);
  const withParts = (parts: Part[][]): Classifier => ({ select: classifier.select, classes: parts.slice(0, -1), fallback: parts.at(-1)! });
  const fixed: ScaleBand = { key: '', classifier: withParts(slots.map((symbols, i) => (changing[i] ? [] : (symbols[0]?.parts ?? [])))), zooms: {} };

  // From the smallest scale (1:∞) to the largest (1:0); neighbours that draw the same symbols merge.
  const limits = [...new Set(slots.flatMap(limitsOf))].sort((a, b) => b - a);
  if (limits.length === 0) return [fixed];
  const ranges: Array<{ smaller: number; larger: number; choice: number[] }> = [];
  [Infinity, ...limits].forEach((smaller, i) => {
    const larger = limits[i] ?? 0;
    const scale = scaleWithin(smaller, larger);
    const choice = slots.map((symbols, slot) => (changing[slot] ? symbolAt(symbols, scale) : -1));
    const last = ranges.at(-1);
    if (last && last.choice.join() === choice.join()) last.larger = larger;
    else ranges.push({ smaller, larger, choice });
  });
  return [
    fixed,
    ...ranges.map(({ smaller, larger, choice }, i) => ({
      key: `scale${i}`,
      classifier: withParts(slots.map((symbols, slot) => symbols[choice[slot]!]?.parts ?? [])),
      zooms: zoomRange(smaller === Infinity ? undefined : smaller, larger),
    })),
  ];
};
