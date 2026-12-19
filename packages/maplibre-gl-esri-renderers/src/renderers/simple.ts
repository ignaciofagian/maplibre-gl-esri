import type { Context } from '../core/context';
import { scaledSymbolParts } from '../symbols/scaled';
import type { SimpleRenderer } from '../types/esri';
import type { ScaledClassifier } from './classifier';

export const simpleClassifier = (renderer: SimpleRenderer, context: Context): ScaledClassifier => ({
  classes: [scaledSymbolParts(renderer, context)],
  fallback: [],
  select: ([value]) => value!,
});
