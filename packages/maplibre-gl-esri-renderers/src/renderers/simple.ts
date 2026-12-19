import type { Context } from '../core/context';
import { symbolParts } from '../symbols';
import type { SimpleRenderer } from '../types/esri';
import type { Classifier } from './classifier';

export const simpleClassifier = (renderer: SimpleRenderer, context: Context): Classifier => ({
  classes: [symbolParts(renderer.symbol, context)],
  fallback: [],
  select: ([value]) => value!,
});
