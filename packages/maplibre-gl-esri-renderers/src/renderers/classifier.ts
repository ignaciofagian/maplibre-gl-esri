import type { Constant, StyleValue } from '../core/expression';
import type { Part } from '../core/part';

/** How a renderer gives each feature its class. */
export interface Classifier {
  /** The parts of each class's symbol, in class order. */
  classes: Part[][];
  /** The parts of the default symbol, for features in no class. */
  fallback: Part[];
  /** An expression giving each feature its class's value (`values` in class order). */
  select(values: Constant[], fallback: Constant): StyleValue;
}
