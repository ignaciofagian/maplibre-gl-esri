import { fromEsriColor } from '../core/color';
import { createContext, type Context } from '../core/context';
import type { Part } from '../core/part';
import { pt, round } from '../core/units';
import { opacityOfStop, VIEW_SCALE } from '../layers/visual-variables';
import { symbolParts } from '../symbols';
import { partsAt, scaledSymbolParts } from '../symbols/scaled';
import type {
  ClassBreaksRenderer,
  ClassSymbols,
  ColorInfo,
  EsriDrawingInfo,
  EsriLayerInfo,
  HeatmapRenderer,
  OpacityInfo,
  SimpleRenderer,
  SizeInfo,
  UniqueValueRenderer,
  VisualVariable,
} from '../types/esri';
import { breakRanges, combinationText, formatNumber, rangeText, rendererTitle, variableTitle } from './labels';
import { buildSwatch, inferGeometry, resizeParts, type SwatchBox } from './swatch';
import { rampToSvg, swatchToSvg } from './svg';
import type { Legend, LegendEntry, LegendGeometry, LegendGroup, LegendItem, LegendOptions, LegendRamp, LegendSizes, LegendText } from './types';

const DEFAULT_TEXT: LegendText = { other: 'Other', high: 'High', low: 'Low' };

const GEOMETRIES: Record<string, LegendGeometry> = {
  esriGeometryPoint: 'point',
  esriGeometryMultipoint: 'point',
  esriGeometryPolyline: 'line',
  esriGeometryPolygon: 'polygon',
  esriGeometryEnvelope: 'polygon',
};

const isDrawingInfo = (input: EsriLayerInfo | EsriDrawingInfo): input is EsriDrawingInfo => 'renderer' in input;

type EntryFields = Omit<LegendEntry, 'kind' | 'swatch' | 'svg'>;

/** What every renderer's legend shares while building one legend. */
interface Scope {
  context: Context;
  text: LegendText;
  box: SwatchBox;
  /** A class's symbol at the legend's scale (the primary one without a scale); null when it draws nothing there. */
  symbol(item: ClassSymbols): Part[] | null;
  entry(parts: Part[], fields: EntryFields): LegendEntry;
}

interface RampStop {
  value: number;
  label: string;
  color: string;
  opacity: number;
}

/** Stops highest first, with their place along a bar that grows with them. */
const ramp = (variable: LegendRamp['variable'], title: string | undefined, stops: RampStop[], box: SwatchBox): LegendRamp => {
  const sorted = [...stops].sort((a, b) => b.value - a.value);
  const high = sorted[0]?.value ?? 0;
  const span = high - (sorted.at(-1)?.value ?? 0);
  const placed = sorted.map((stop, i) => ({ ...stop, offset: round(span > 0 ? (high - stop.value) / span : i / Math.max(1, sorted.length - 1)) }));
  const height = box.size * Math.max(2, sorted.length - 1);
  return { kind: 'ramp', variable, ...(title ? { title } : {}), stops: placed, width: box.size, height, svg: rampToSvg(placed, box.size, height) };
};

const rgb = (color: readonly number[]): string => `rgb(${color[0]}, ${color[1]}, ${color[2]})`;

const colorRamp = (info: ColorInfo, scope: Scope): LegendRamp | null => {
  const stops = (info.stops ?? []).flatMap((stop): RampStop[] => {
    const color = fromEsriColor(stop.color);
    return color ? [{ value: stop.value, label: stop.label ?? formatNumber(stop.value), color: rgb(color), opacity: color[3] }] : [];
  });
  return stops.length ? ramp('color', variableTitle(info), stops, scope.box) : null;
};

const PAINT_COLORS = ['fill-color', 'line-color', 'circle-color'];

const opacityRamp = (info: OpacityInfo, parts: Part[], scope: Scope): LegendRamp | null => {
  if (!info.stops?.length) return null;
  const paint = parts.flatMap((part) => PAINT_COLORS.map((name) => part.paint[name])).find((value) => typeof value === 'string');
  const color = typeof paint === 'string' ? paint : 'rgb(128, 128, 128)';
  const stops = info.stops.map((stop) => ({
    value: stop.value,
    label: stop.label ?? formatNumber(stop.value),
    color,
    opacity: round(opacityOfStop(info, stop)),
  }));
  return ramp('opacity', variableTitle(info), stops, scope.box);
};

/** The data values and sizes (points) a size variable shows; null for sizes by scale or of outlines, which ArcGIS leaves out too. */
const sizeStops = (info: SizeInfo): Array<{ value: number; size: number; label: string }> | null => {
  if (info.target === 'outline' || (info.valueExpression && VIEW_SCALE.test(info.valueExpression))) return null;
  if (info.stops?.length) return info.stops.map((stop) => ({ value: stop.value, size: stop.size ?? 0, label: stop.label ?? formatNumber(stop.value) }));
  const { minDataValue = 0, maxDataValue = 1, minSize, maxSize } = info;
  if (typeof minSize !== 'number' || typeof maxSize !== 'number') return null;
  return [
    { value: minDataValue, size: minSize, label: formatNumber(minDataValue) },
    { value: maxDataValue, size: maxSize, label: formatNumber(maxDataValue) },
  ];
};

const sizes = (info: SizeInfo, parts: Part[], scope: Scope): LegendSizes | null => {
  const stops = sizeStops(info);
  if (!stops) return null;
  const entries = stops
    .sort((a, b) => b.value - a.value)
    .flatMap((stop) => {
      const resized = resizeParts(parts, pt(stop.size));
      return resized ? [scope.entry(resized, { label: stop.label, value: stop.value })] : [];
    });
  const title = variableTitle(info);
  return entries.length ? { kind: 'size', ...(title ? { title } : {}), entries } : null;
};

/** The visual variables as ArcGIS' legend shows them; rotation shows nothing. `parts` is the symbol they change. */
const variableItems = (variables: VisualVariable[] | undefined, parts: Part[], scope: Scope): LegendItem[] =>
  (variables ?? []).flatMap((variable) => {
    if (variable.legendOptions?.showLegend === false) return [];
    switch (variable.type) {
      case 'colorInfo':
        return colorRamp(variable, scope) ?? [];
      case 'opacityInfo':
      case 'transparencyInfo':
        return opacityRamp(variable, parts, scope) ?? [];
      case 'sizeInfo':
        return sizes(variable, parts, scope) ?? [];
      case 'rotationInfo':
        return [];
      default:
        scope.context.warn(`Visual variable ${(variable as { type: string }).type} is not supported.`);
        return [];
    }
  });

const defaultEntry = (renderer: UniqueValueRenderer | ClassBreaksRenderer, scope: Scope): LegendEntry[] => {
  const parts = renderer.defaultSymbol ? scope.symbol({ symbol: renderer.defaultSymbol }) : null;
  return parts ? [scope.entry(parts, { label: renderer.defaultLabel || scope.text.other, default: true })] : [];
};

const simpleItems = (renderer: SimpleRenderer, scope: Scope): LegendItem[] => {
  const parts = scope.symbol(renderer);
  if (!parts) return [];
  const variables = variableItems(renderer.visualVariables, parts, scope);
  // ArcGIS shows a simple renderer's visual variables instead of its symbol.
  return variables.length ? variables : [scope.entry(parts, { label: renderer.label ?? '' })];
};

/** Classes with the same label and swatch read as one in a legend: their values are joined. */
const mergeAlike = (entries: LegendEntry[]): LegendEntry[] => {
  const byKey = new Map<string, LegendEntry>();
  for (const entry of entries) {
    const key = `${entry.label}\u0000${entry.svg}`;
    const seen = byKey.get(key);
    if (seen) seen.values = [...(seen.values ?? []), ...(entry.values ?? [])];
    else byKey.set(key, { ...entry });
  }
  return [...byKey.values()];
};

const uniqueValueItems = (renderer: UniqueValueRenderer, scope: Scope): LegendItem[] => {
  const delimiter = renderer.fieldDelimiter || ',';
  // Renderers with groups also list their classes as plain infos, without the headings.
  const items: Array<LegendEntry | LegendGroup> = renderer.uniqueValueGroups?.length
    ? renderer.uniqueValueGroups.map((group) => ({
        kind: 'group',
        heading: group.heading ?? '',
        entries: mergeAlike(
          (group.classes ?? []).flatMap((item) => {
            const parts = scope.symbol(item);
            const values = (item.values ?? []).map((combination) => combinationText(combination, delimiter));
            return parts ? [scope.entry(parts, { label: item.label || values.join(', '), values })] : [];
          }),
        ),
      }))
    : mergeAlike(
        (renderer.uniqueValueInfos ?? []).flatMap((info) => {
          const parts = scope.symbol(info);
          return parts ? [scope.entry(parts, { label: info.label || String(info.value), values: [String(info.value)] })] : [];
        }),
      );
  const first = renderer.uniqueValueGroups?.length ? renderer.uniqueValueGroups.flatMap((group) => group.classes ?? [])[0] : renderer.uniqueValueInfos?.[0];
  const base = symbolParts(first?.symbol, scope.context);
  return [...items, ...defaultEntry(renderer, scope), ...variableItems(renderer.visualVariables, base, scope)];
};

const classBreaksItems = (renderer: ClassBreaksRenderer, scope: Scope): LegendItem[] => {
  const background = symbolParts(renderer.backgroundFillSymbol, scope.context);
  const ranges = breakRanges(renderer);
  const infos = renderer.classBreakInfos ?? [];
  const entries = infos.flatMap((info, i) => {
    const parts = scope.symbol(info);
    const range = ranges[i]!;
    return parts ? [scope.entry([...background, ...parts], { label: info.label || rangeText(range.min, range.max), range })] : [];
  });
  return [...entries, ...defaultEntry(renderer, scope), ...variableItems(renderer.visualVariables, symbolParts(infos[0]?.symbol, scope.context), scope)];
};

const heatmapItems = (renderer: HeatmapRenderer, scope: Scope): LegendItem[] => {
  const stops = (renderer.colorStops ?? []).flatMap((stop): RampStop[] => {
    const color = fromEsriColor(stop.color);
    return color ? [{ value: stop.ratio, label: '', color: rgb(color), opacity: color[3] }] : [];
  });
  if (stops.length === 0) return [];
  const item = ramp('heatmap', undefined, stops, scope.box);
  const last = item.stops.length - 1;
  return [{ ...item, stops: item.stops.map((stop, i) => ({ ...stop, label: i === 0 ? scope.text.high : i === last ? scope.text.low : '' })) }];
};

type Builders = {
  simple: (renderer: SimpleRenderer, scope: Scope) => LegendItem[];
  uniqueValue: (renderer: UniqueValueRenderer, scope: Scope) => LegendItem[];
  classBreaks: (renderer: ClassBreaksRenderer, scope: Scope) => LegendItem[];
  heatmap: (renderer: HeatmapRenderer, scope: Scope) => LegendItem[];
};

/** One legend builder per renderer type, as in `src/renderers/index.ts`. */
const BUILDERS: Builders = { simple: simpleItems, uniqueValue: uniqueValueItems, classBreaks: classBreaksItems, heatmap: heatmapItems };

/**
 * What a layer's renderer draws, for a legend: one entry per class with its label and swatch,
 * groups, the default symbol, and the visual variables. Never throws on what it does not know:
 * it reports it in `warnings`.
 */
export const legend = (layer: EsriLayerInfo | EsriDrawingInfo, options: LegendOptions = {}): Legend => {
  const info: EsriLayerInfo = isDrawingInfo(layer) ? { drawingInfo: layer } : layer;
  const geometry = options.geometry ?? GEOMETRIES[info.geometryType ?? ''];
  const { context, warnings } = createContext('legend');
  const box: SwatchBox = { size: options.size ?? 20, maxSize: options.maxSize ?? 48 };
  const scope: Scope = {
    context,
    text: { ...DEFAULT_TEXT, ...options.text },
    box,
    symbol: (item) => (options.scale === undefined ? symbolParts(item.symbol, context) : partsAt(scaledSymbolParts(item, context), options.scale)),
    entry: (parts, fields) => {
      const swatch = buildSwatch(parts, geometry ?? inferGeometry(parts), (id) => context.images.get(id), box);
      return { kind: 'entry', ...fields, swatch, svg: swatchToSvg(swatch) };
    },
  };
  const renderer = info.drawingInfo?.renderer;
  if (!renderer) return { items: [], warnings: [] };
  const build = BUILDERS[renderer.type as keyof Builders] as ((renderer: unknown, scope: Scope) => LegendItem[]) | undefined;
  if (!build) context.warn(`Renderer type ${renderer.type} is not supported.`);
  const items = build ? build(renderer, scope) : [];
  const title = rendererTitle(renderer);
  return { ...(title ? { title } : {}), items, warnings: [...warnings] };
};
