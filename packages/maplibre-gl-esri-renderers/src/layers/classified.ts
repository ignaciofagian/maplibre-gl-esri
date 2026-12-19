import type { FilterSpecification } from '@maplibre/maplibre-gl-style-spec';
import { expression, type Constant, type StyleValue } from '../core/expression';
import type { Part, PartKind } from '../core/part';
import type { Classifier } from '../renderers/classifier';
import type { LayerContent, LayerType } from './base';

const LAYER_TYPES: Record<PartKind, LayerType> = { fill: 'fill', pattern: 'fill', line: 'line', circle: 'circle', icon: 'symbol', text: 'symbol' };

// Drawing order: areas under lines, lines under markers, text on top.
const KIND_ORDER: PartKind[] = ['fill', 'pattern', 'line', 'circle', 'icon', 'text'];

/** Sorts groups of parts into drawing order. */
export const byKind = (a: { kind: PartKind }, b: { kind: PartKind }): number => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind);

/** The parts of every class that one layer draws: same kind, role and fixed properties. */
export interface PartGroup {
  key: string;
  kind: PartKind;
  role: Part['role'];
  /** One entry per class, then the default symbol's; undefined where that symbol has no such part. */
  parts: Array<Part | undefined>;
}

const groupKey = (part: Part): string => `${part.kind}|${part.role}|${JSON.stringify(part.fixed ?? {})}`;

/** Parts of all classes, matched across classes: the n-th part of a kind in one symbol joins the n-th of the others. */
export const groupParts = (symbols: Part[][]): PartGroup[] => {
  const groups = new Map<string, PartGroup>();
  symbols.forEach((parts, symbol) => {
    const seen = new Map<string, number>();
    for (const part of parts) {
      const base = groupKey(part);
      const ordinal = seen.get(base) ?? 0;
      seen.set(base, ordinal + 1);
      const key = `${base}|${ordinal}`;
      const group = groups.get(key) ?? { key, kind: part.kind, role: part.role, parts: Array<Part | undefined>(symbols.length).fill(undefined) };
      group.parts[symbol] = part;
      groups.set(key, group);
    }
  });
  return [...groups.values()].sort(byKind);
};

const same = (a: Constant, b: Constant): boolean => JSON.stringify(a) === JSON.stringify(b);

/** A property's value per class as one value: a constant when every class agrees. */
export const classProperty = (classifier: Classifier, values: Array<Constant | undefined>): StyleValue => {
  const placeholder = values.find((value) => value !== undefined)!;
  const filled = values.map((value) => value ?? placeholder);
  const fallback = filled.at(-1)!;
  if (filled.every((value) => same(value, fallback))) return fallback;
  return classifier.select(filled.slice(0, -1), fallback);
};

const presence = (classifier: Classifier, group: PartGroup): FilterSpecification | null | false => {
  const has = classProperty(
    classifier,
    group.parts.map((part) => part !== undefined),
  );
  if (has === true) return null;
  if (has === false) return false;
  return expression('==', has, true) as FilterSpecification;
};

const properties = (classifier: Classifier, group: PartGroup, of: (part: Part) => Record<string, Constant>): Record<string, StyleValue> => {
  const names = [...new Set(group.parts.flatMap((part) => (part ? Object.keys(of(part)) : [])))];
  return Object.fromEntries(names.map((name) => [name, classProperty(classifier, group.parts.map((part) => part && of(part)[name]))]));
};

export interface ClassifiedLayer {
  group: PartGroup;
  content: LayerContent;
}

/** One layer per part group, each property chosen per feature by the renderer's classes. */
export const classifiedLayers = (classifier: Classifier, id: string): ClassifiedLayer[] => {
  const groups = groupParts([...classifier.classes, classifier.fallback]);
  return groups.flatMap((group, index): ClassifiedLayer[] => {
    const filter = presence(classifier, group);
    if (filter === false) return [];
    const fixed = group.parts.find((part) => part)?.fixed;
    return [
      {
        group,
        content: {
          id: `${id}-${group.kind}-${index}`,
          type: LAYER_TYPES[group.kind],
          paint: { ...properties(classifier, group, (part) => part.paint), ...fixed?.paint },
          layout: { ...properties(classifier, group, (part) => part.layout), ...fixed?.layout },
          filter,
        },
      },
    ];
  });
};
