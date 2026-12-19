import type { Context } from '../core/context';
import { expression, get, toNumber, type Expression } from '../core/expression';
import { arcadeToValue } from '../expressions/arcade';

/** A numeric value per feature: a field, optionally divided by another, or a one-line Arcade expression. */
export const numericValue = (source: { field?: string | null; normalizationField?: string; valueExpression?: string | null }, context: Context): Expression | null => {
  if (source.valueExpression) {
    try {
      const value = arcadeToValue(source.valueExpression);
      return Array.isArray(value) ? toNumber(value) : expression('literal', value);
    } catch (error) {
      context.warn(`Arcade expression not supported: ${source.valueExpression} (${(error as Error).message}).`);
      return null;
    }
  }
  if (!source.field) return null;
  const value = toNumber(get(source.field));
  return source.normalizationField ? expression('/', value, toNumber(get(source.normalizationField))) : value;
};
