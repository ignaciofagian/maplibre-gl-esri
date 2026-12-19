import type { Context } from '../core/context';
import { expression, get, literal, toText, type Constant, type Expression } from '../core/expression';
import { arcadeToText } from '../expressions/arcade';
import { symbolParts } from '../symbols';
import type { RendererSymbol, UniqueValueRenderer } from '../types/esri';
import type { Classifier } from './classifier';

interface ValueClass {
  values: string[];
  symbol: RendererSymbol | null | undefined;
}

const classesOf = (renderer: UniqueValueRenderer, delimiter: string): ValueClass[] => {
  if (renderer.uniqueValueInfos?.length) return renderer.uniqueValueInfos.map((info) => ({ values: [String(info.value)], symbol: info.symbol }));
  return (renderer.uniqueValueGroups ?? []).flatMap((group) =>
    (group.classes ?? []).map((item) => ({ values: (item.values ?? []).map((combination) => combination.map(String).join(delimiter)), symbol: item.symbol })),
  );
};

const keyOf = (renderer: UniqueValueRenderer, delimiter: string, context: Context): Expression | null => {
  if (renderer.valueExpression) {
    try {
      const key = arcadeToText(renderer.valueExpression);
      return Array.isArray(key) ? key : expression('literal', key);
    } catch (error) {
      context.warn(`Arcade expression not supported: ${renderer.valueExpression} (${(error as Error).message}); drawing the default symbol.`);
      return null;
    }
  }
  const fields = [renderer.field1, renderer.field2, renderer.field3].filter((field): field is string => Boolean(field));
  if (fields.length === 0) return null;
  if (fields.length === 1) return toText(get(fields[0]!));
  return expression('concat', ...fields.flatMap((field, i) => (i === 0 ? [toText(get(field))] : [delimiter, toText(get(field))])));
};

export const uniqueValueClassifier = (renderer: UniqueValueRenderer, context: Context): Classifier => {
  const delimiter = renderer.fieldDelimiter || ',';
  const classes = classesOf(renderer, delimiter);
  const key = keyOf(renderer, delimiter, context);
  return {
    classes: classes.map((item) => symbolParts(item.symbol, context)),
    fallback: symbolParts(renderer.defaultSymbol, context),
    select: (values, fallback) => {
      if (!key) return fallback;
      // A label may appear in one class only, and classes that look the same share a branch.
      const seen = new Set<string>();
      const branches = new Map<string, { value: Constant; labels: string[] }>();
      classes.forEach((item, i) => {
        const value = values[i]!;
        const labels = item.values.filter((label) => !seen.has(label));
        labels.forEach((label) => seen.add(label));
        if (labels.length === 0 || JSON.stringify(value) === JSON.stringify(fallback)) return;
        const branchKey = JSON.stringify(value);
        const branch = branches.get(branchKey) ?? { value, labels: [] };
        branch.labels.push(...labels);
        branches.set(branchKey, branch);
      });
      if (branches.size === 0) return fallback;
      const cases = [...branches.values()].flatMap(({ value, labels }) => [labels.length === 1 ? labels[0] : labels, literal(value)]);
      return expression('match', key, ...cases, literal(fallback));
    },
  };
};
