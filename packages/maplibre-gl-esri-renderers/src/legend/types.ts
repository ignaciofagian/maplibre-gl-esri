import type { StyleImage } from '../images/style-image';

export type LegendGeometry = 'point' | 'line' | 'polygon';

/** Words the legend writes itself. */
export interface LegendText {
  /** The default symbol's label when the renderer has no `defaultLabel`. */
  other: string;
  /** Heatmap ends. */
  high: string;
  low: string;
}

export interface LegendOptions {
  /** Shape of the swatches; by default the layer's `geometryType`, else what each symbol draws. */
  geometry?: LegendGeometry;
  /** Default swatch width and height, CSS pixels (default 20). */
  size?: number;
  /** Largest swatch side: bigger markers are scaled down to it (default 48). */
  maxSize?: number;
  /**
   * A scale denominator: each class shows the symbol it draws at that scale, and classes that draw
   * nothing there are left out. By default each class shows its primary symbol.
   */
  scale?: number;
  text?: Partial<LegendText>;
}

export type SwatchPaint = { type: 'color'; color: string } | { type: 'pattern'; image: StyleImage };

export interface SwatchStroke {
  color: string;
  width: number;
  /** Dash and gap lengths, CSS pixels. */
  dash?: number[];
  cap: 'butt' | 'round' | 'square';
  join: 'bevel' | 'round' | 'miter';
}

/** Something a swatch draws, in CSS pixels with y down. */
export type SwatchShape =
  | { type: 'rect'; x: number; y: number; width: number; height: number; fill?: SwatchPaint; stroke?: SwatchStroke }
  | { type: 'line'; x1: number; y1: number; x2: number; y2: number; stroke: SwatchStroke }
  | { type: 'circle'; cx: number; cy: number; r: number; fill: string; stroke?: SwatchStroke }
  /** Centered on (cx, cy), rotated clockwise around it. */
  | { type: 'image'; cx: number; cy: number; width: number; height: number; rotate: number; image: StyleImage }
  | { type: 'text'; x: number; y: number; text: string; color: string; size: number };

/** A symbol's picture, bottom shape first. */
export interface Swatch {
  width: number;
  height: number;
  shapes: SwatchShape[];
}

export interface LegendEntry {
  kind: 'entry';
  label: string;
  /** Unique values: the values of the class, fields joined by the renderer's delimiter. */
  values?: string[];
  /** Class breaks: the range, minimum excluded (null when there is none). */
  range?: { min: number | null; max: number };
  /** Size visual variables: the data value drawn at this size. */
  value?: number;
  /** The renderer's default symbol. */
  default?: boolean;
  swatch: Swatch;
  /** The swatch as a standalone SVG document. */
  svg: string;
}

export interface LegendGroup {
  kind: 'group';
  heading: string;
  entries: LegendEntry[];
}

export interface LegendRampStop {
  value: number;
  label: string;
  /** CSS color, and the opacity to draw it with. */
  color: string;
  opacity: number;
  /** Position along the ramp, 0 at the top. */
  offset: number;
}

/** A continuous ramp, highest value at the top: color and opacity visual variables, heatmaps. */
export interface LegendRamp {
  kind: 'ramp';
  variable: 'color' | 'opacity' | 'heatmap';
  title?: string;
  stops: LegendRampStop[];
  width: number;
  height: number;
  svg: string;
}

/** A size visual variable: the symbol at its sizes, largest first. */
export interface LegendSizes {
  kind: 'size';
  title?: string;
  entries: LegendEntry[];
}

export type LegendItem = LegendEntry | LegendGroup | LegendRamp | LegendSizes;

export interface Legend {
  /** From the renderer's `legendOptions.title`, else its fields. */
  title?: string;
  /** In renderer order; the default symbol last, then the visual variables. */
  items: LegendItem[];
  /** What was drawn approximately or left out. */
  warnings: string[];
}
