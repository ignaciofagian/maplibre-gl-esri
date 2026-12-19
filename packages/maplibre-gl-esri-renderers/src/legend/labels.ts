import { round } from '../core/units';
import type { ClassBreaksRenderer, EsriRenderer, UniqueValueRenderer, VisualVariable } from '../types/esri';

export const formatNumber = (value: number): string => String(round(value, 6));

/** A class break's text when it has no label, as ArcGIS writes it. */
export const rangeText = (min: number | null, max: number): string => (min === null ? `≤ ${formatNumber(max)}` : `${formatNumber(min)} – ${formatNumber(max)}`);

/** Each class break's range: from its own minimum, else the previous maximum, else the renderer's minimum. */
export const breakRanges = (renderer: ClassBreaksRenderer): Array<{ min: number | null; max: number }> => {
  const infos = renderer.classBreakInfos ?? [];
  return infos.map((info, i) => ({ min: info.classMinValue ?? (i === 0 ? renderer.minValue : infos[i - 1]!.classMaxValue) ?? null, max: info.classMaxValue }));
};

/** A unique value class's values, fields joined by the delimiter as the renderer matches them. */
export const combinationText = (values: Array<string | number>, delimiter: string): string => values.map(String).join(delimiter);

const fieldsOf = (renderer: UniqueValueRenderer): string =>
  [renderer.field1, renderer.field2, renderer.field3].filter((field): field is string => Boolean(field)).join(', ');

/** The legend title: `legendOptions.title`, else the value expression's title, else the fields. */
export const rendererTitle = (renderer: EsriRenderer): string | undefined => {
  if ('legendOptions' in renderer && renderer.legendOptions?.title) return renderer.legendOptions.title;
  switch (renderer.type) {
    case 'uniqueValue':
      return renderer.valueExpressionTitle || fieldsOf(renderer) || undefined;
    case 'classBreaks': {
      const field = renderer.normalizationType === 'esriNormalizeByField' && renderer.field && renderer.normalizationField ? `${renderer.field} / ${renderer.normalizationField}` : renderer.field;
      return renderer.valueExpressionTitle || field || undefined;
    }
    case 'heatmap':
      return renderer.field || undefined;
    default:
      return undefined;
  }
};

export const variableTitle = (variable: VisualVariable): string | undefined =>
  variable.legendOptions?.title || variable.valueExpressionTitle || (variable.field && variable.normalizationField ? `${variable.field} / ${variable.normalizationField}` : variable.field) || undefined;
