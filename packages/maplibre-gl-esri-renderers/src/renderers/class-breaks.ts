import type { Context } from '../core/context';
import { expression, literal, type Expression } from '../core/expression';
import { scaledSymbolParts } from '../symbols/scaled';
import type { ClassBreaksRenderer } from '../types/esri';
import type { ScaledClassifier } from './classifier';
import { numericValue } from './value';

const normalized = (renderer: ClassBreaksRenderer, value: Expression): Expression => {
  switch (renderer.normalizationType) {
    case 'esriNormalizeByLog':
      return expression('log10', value);
    case 'esriNormalizeByPercentOfTotal':
      return expression('*', expression('/', value, renderer.normalizationTotal || 1), 100);
    default:
      return value;
  }
};

export const classBreaksClassifier = (renderer: ClassBreaksRenderer, context: Context): ScaledClassifier => {
  const infos = renderer.classBreakInfos ?? [];
  const field = numericValue(
    { field: renderer.field, valueExpression: renderer.valueExpression, ...(renderer.normalizationType === 'esriNormalizeByField' && renderer.normalizationField ? { normalizationField: renderer.normalizationField } : {}) },
    context,
  );
  const value = field && normalized(renderer, field);
  return {
    classes: infos.map((info) => scaledSymbolParts(info, context)),
    fallback: scaledSymbolParts({ symbol: renderer.defaultSymbol }, context),
    select: (values, fallback) => {
      if (!value || infos.length === 0) return fallback;
      // Classes run (previous maximum, maximum]; below the minimum is the default.
      const below = renderer.minValue === undefined ? [] : [expression('<', value, renderer.minValue), literal(fallback)];
      const branches = infos.flatMap((info, i) => [expression('<=', value, info.classMaxValue), literal(values[i]!)]);
      return expression('case', ...below, ...branches, literal(fallback));
    },
  };
};
