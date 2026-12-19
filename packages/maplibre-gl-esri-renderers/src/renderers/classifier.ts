import type { Constant, StyleValue } from '../core/expression';
import type { Part } from '../core/part';
import type { ScaledParts } from '../symbols/scaled';

/** How a renderer gives each feature its class; `ClassSymbol` is what draws one class. */
export interface Classifier<ClassSymbol = Part[]> {
  /** Each class's symbol, in class order. */
  classes: ClassSymbol[];
  /** The default symbol, for features in no class. */
  fallback: ClassSymbol;
  /** An expression giving each feature its class's value (`values` in class order). */
  select(values: Constant[], fallback: Constant): StyleValue;
}

/** A renderer's classifier as it comes: each class with its symbols by scale. */
export type ScaledClassifier = Classifier<ScaledParts[]>;
