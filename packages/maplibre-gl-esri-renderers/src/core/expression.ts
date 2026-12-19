import type { ExpressionSpecification } from '@maplibre/maplibre-gl-style-spec';

export type Expression = ExpressionSpecification;

/** A constant paint or layout value. */
export type Constant = string | number | boolean | readonly number[] | readonly string[];

export type StyleValue = Constant | Expression;

/** Builds an expression; the style spec's tuple types are checked by MapLibre's validator in the tests. */
export const expression = (...items: unknown[]): Expression => items as Expression;

/** A constant as an expression operand: arrays need `literal`. */
export const literal = (value: Constant): unknown => (Array.isArray(value) ? ['literal', value] : value);

export const get = (field: string): Expression => expression('get', field);
export const toNumber = (value: Expression): Expression => expression('to-number', value);
export const toText = (value: Expression): Expression => expression('to-string', value);
