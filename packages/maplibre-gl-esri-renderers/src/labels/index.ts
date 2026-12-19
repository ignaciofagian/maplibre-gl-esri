import type { FilterSpecification } from '@maplibre/maplibre-gl-style-spec';
import type { Context } from '../core/context';
import { get, toText, type Constant, type Expression, type StyleValue } from '../core/expression';
import { pt, round, zoomRange } from '../core/units';
import { arcadeToText } from '../expressions/arcade';
import { labelExpressionToText } from '../expressions/label-expression';
import { sqlToFilter } from '../expressions/sql';
import type { LayerContent } from '../layers/base';
import { cimTextStyle } from '../symbols/cim/text';
import { esriTextStyle, type TextStyle } from '../symbols/esri/text';
import { textProperties } from '../symbols/parts';
import type { CIMTextSymbol } from '../types/cim';
import type { LabelClass, TextSymbol } from '../types/esri';
import { labelPlacement } from './placement';

const textOf = (label: LabelClass): Expression | string => {
  const info = label.labelExpressionInfo;
  if (info?.expression) return arcadeToText(info.expression);
  if (info?.value) {
    const pieces = info.value.split(/(\{[^}]+\})/).filter(Boolean);
    const values = pieces.map((piece) => (/^\{.+\}$/.test(piece) ? toText(get(piece.slice(1, -1))) : piece));
    return values.length === 1 ? values[0]! : (['concat', ...values] as Expression);
  }
  return labelExpressionToText(label.labelExpression ?? '');
};

const styleOf = (label: LabelClass, context: Context): TextStyle => {
  const symbol = label.symbol?.type === 'CIMSymbolReference' ? label.symbol.symbol : label.symbol;
  if (symbol?.type === 'esriTS') return esriTextStyle(symbol as TextSymbol, context);
  if (symbol?.type === 'CIMTextSymbol') return cimTextStyle(symbol as CIMTextSymbol, context);
  if (symbol) context.warn(`Label symbol ${symbol.type} drawn as plain text.`);
  return esriTextStyle(undefined, context);
};

const filterOf = (label: LabelClass): FilterSpecification | null => (label.where ? sqlToFilter(label.where) : null);

const labelLayer = (label: LabelClass, index: number, id: string, context: Context): LayerContent | null => {
  let text: Expression | string;
  let filter: FilterSpecification | null;
  try {
    text = textOf(label);
    filter = filterOf(label);
  } catch (error) {
    context.warn(`Label class ${index} skipped: ${(error as Error).message}.`);
    return null;
  }
  const style = styleOf(label, context);
  const { paint, layout } = textProperties(style);
  const placement = labelPlacement(label.labelPlacement);
  const [dx = 0, dy = 0] = (layout['text-offset'] as number[] | undefined) ?? [];
  const [sx, sy] = placement?.shift ?? [0, 0];
  const labelLayout: Record<string, StyleValue> = {
    ...layout,
    ...placement?.layout,
    'text-field': text,
    'text-offset': [round(dx + sx), round(dy + sy)],
    'text-max-width': 20,
    ...(label.deconflictionStrategy === 'none' ? { 'text-allow-overlap': true, 'text-ignore-placement': true } : {}),
    ...(label.repeatLabelDistance && placement?.layout['symbol-placement'] === 'line' ? { 'symbol-spacing': pt(label.repeatLabelDistance) } : {}),
    ...(label.priority !== undefined ? { 'symbol-sort-key': label.priority } : {}),
  };
  if (label.labelPlacement && !placement) context.warn(`Label placement ${label.labelPlacement} drawn at the feature's center.`);
  return { id: `${id}-label-${index}`, type: 'symbol', paint: paint as Record<string, Constant>, layout: labelLayout, filter, ...zoomRange(label.minScale, label.maxScale) };
};

/** One symbol layer per label class. Text fonts must exist on the style's glyph server (see the `textFont` option). */
export const labelLayers = (labels: LabelClass[], id: string, context: Context): LayerContent[] =>
  labels.flatMap((label, index) => {
    const layer = labelLayer(label, index, id, context);
    return layer ? [layer] : [];
  });
