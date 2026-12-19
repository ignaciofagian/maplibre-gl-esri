import type { CIMSymbolReference, CIMTextSymbol } from './cim';

/** [r, g, b, a], every channel 0–255. */
export type EsriColor = number[];

export interface EsriFont {
  family?: string;
  /** Points. */
  size?: number;
  style?: 'normal' | 'italic' | 'oblique';
  weight?: 'normal' | 'bold' | 'bolder' | 'lighter';
  decoration?: string;
}

export interface SimpleLineSymbol {
  type: 'esriSLS';
  style?: string;
  color?: EsriColor | null;
  /** Points. */
  width?: number;
}

export interface SimpleFillSymbol {
  type: 'esriSFS';
  style?: string;
  color?: EsriColor | null;
  outline?: SimpleLineSymbol | null;
}

export interface PictureFillSymbol {
  type: 'esriPFS';
  imageData?: string;
  contentType?: string;
  url?: string;
  /** Points. */
  width?: number;
  height?: number;
  xscale?: number;
  yscale?: number;
  outline?: SimpleLineSymbol | null;
}

export interface SimpleMarkerSymbol {
  type: 'esriSMS';
  style?: string;
  color?: EsriColor | null;
  /** Points. */
  size?: number;
  /** Degrees, counter-clockwise. */
  angle?: number;
  xoffset?: number;
  yoffset?: number;
  /** SVG path data, for `esriSMSPath`. */
  path?: string;
  outline?: SimpleLineSymbol | null;
}

export interface PictureMarkerSymbol {
  type: 'esriPMS';
  imageData?: string;
  contentType?: string;
  url?: string;
  /** Points. */
  width?: number;
  height?: number;
  angle?: number;
  xoffset?: number;
  yoffset?: number;
}

export interface TextSymbol {
  type: 'esriTS';
  color?: EsriColor | null;
  backgroundColor?: EsriColor | null;
  borderLineColor?: EsriColor | null;
  haloColor?: EsriColor | null;
  /** Points. */
  haloSize?: number;
  font?: EsriFont;
  text?: string;
  angle?: number;
  xoffset?: number;
  yoffset?: number;
  horizontalAlignment?: 'left' | 'right' | 'center' | 'justify';
  verticalAlignment?: 'baseline' | 'top' | 'middle' | 'bottom';
}

export type EsriSymbol = SimpleLineSymbol | SimpleFillSymbol | PictureFillSymbol | SimpleMarkerSymbol | PictureMarkerSymbol | TextSymbol;

/** A symbol as a renderer may carry it: a simple Esri symbol or a CIM one. */
export type RendererSymbol = EsriSymbol | CIMSymbolReference;

export interface VisualVariableStop {
  value: number;
  color?: EsriColor;
  size?: number;
  opacity?: number;
  /** transparencyInfo stops: 0–100. */
  transparency?: number;
  label?: string;
}

/** How a renderer or visual variable shows in the legend. */
export interface EsriLegendOptions {
  title?: string;
  showLegend?: boolean;
}

interface VisualVariableBase {
  field?: string;
  normalizationField?: string;
  /** Arcade; `$feature.FIELD` forms are supported, `$view.scale` for size by scale. */
  valueExpression?: string | null;
  valueExpressionTitle?: string;
  legendOptions?: EsriLegendOptions;
}

export interface ColorInfo extends VisualVariableBase {
  type: 'colorInfo';
  stops?: VisualVariableStop[];
}

export interface OpacityInfo extends VisualVariableBase {
  type: 'transparencyInfo' | 'opacityInfo';
  stops?: VisualVariableStop[];
}

export interface SizeInfo extends VisualVariableBase {
  type: 'sizeInfo';
  target?: 'outline';
  stops?: VisualVariableStop[];
  minDataValue?: number;
  maxDataValue?: number;
  /** Points, or a size-by-scale variable. */
  minSize?: number | SizeInfo;
  maxSize?: number | SizeInfo;
  valueUnit?: string;
}

export interface RotationInfo extends VisualVariableBase {
  type: 'rotationInfo';
  rotationType?: 'geographic' | 'arithmetic';
}

export type VisualVariable = ColorInfo | OpacityInfo | SizeInfo | RotationInfo;

interface RendererBase {
  visualVariables?: VisualVariable[];
  legendOptions?: EsriLegendOptions;
  /** Legacy rotation: `[FIELD]`. */
  rotationExpression?: string;
  rotationType?: 'geographic' | 'arithmetic';
}

export interface SimpleRenderer extends RendererBase {
  type: 'simple';
  symbol?: RendererSymbol | null;
  label?: string;
}

/** A renderer class's symbol, and the ones it switches to at other scales. */
export interface ClassSymbols {
  symbol?: RendererSymbol | null;
  /** The first of `symbol` and these whose scale range holds the map scale is drawn. */
  alternateSymbols?: CIMSymbolReference[];
}

export interface UniqueValueInfo extends ClassSymbols {
  value: string | number;
  label?: string;
}

export interface UniqueValueClass extends ClassSymbols {
  label?: string;
  /** Each entry is one combination of field values. */
  values?: Array<Array<string | number>>;
}

export interface UniqueValueRenderer extends RendererBase {
  type: 'uniqueValue';
  field1?: string;
  field2?: string | null;
  field3?: string | null;
  fieldDelimiter?: string | null;
  valueExpression?: string | null;
  valueExpressionTitle?: string;
  defaultSymbol?: RendererSymbol | null;
  defaultLabel?: string;
  uniqueValueInfos?: UniqueValueInfo[];
  uniqueValueGroups?: Array<{ heading?: string; classes?: UniqueValueClass[] }>;
}

export interface ClassBreakInfo extends ClassSymbols {
  classMinValue?: number;
  classMaxValue: number;
  label?: string;
}

export interface ClassBreaksRenderer extends RendererBase {
  type: 'classBreaks';
  field?: string;
  valueExpression?: string | null;
  valueExpressionTitle?: string;
  minValue?: number;
  normalizationType?: 'esriNormalizeByField' | 'esriNormalizeByLog' | 'esriNormalizeByPercentOfTotal';
  normalizationField?: string;
  normalizationTotal?: number;
  defaultSymbol?: RendererSymbol | null;
  defaultLabel?: string;
  backgroundFillSymbol?: RendererSymbol | null;
  classBreakInfos?: ClassBreakInfo[];
}

export interface HeatmapRenderer {
  type: 'heatmap';
  field?: string | null;
  /** Points. */
  blurRadius?: number;
  colorStops?: Array<{ ratio: number; color: EsriColor }>;
  minPixelIntensity?: number;
  maxPixelIntensity?: number;
  legendOptions?: EsriLegendOptions;
}

/** Renderers this package does not draw; they are reported, not thrown. */
export interface OtherRenderer {
  type: 'dotDensity' | 'pieChart' | 'dictionary' | 'vectorField' | 'flowRenderer';
}

export type EsriRenderer = SimpleRenderer | UniqueValueRenderer | ClassBreaksRenderer | HeatmapRenderer | OtherRenderer;

export interface LabelClass {
  labelExpression?: string;
  labelExpressionInfo?: { expression?: string; value?: string };
  labelPlacement?: string;
  where?: string | null;
  minScale?: number;
  maxScale?: number;
  symbol?: TextSymbol | CIMTextSymbol | CIMSymbolReference;
  deconflictionStrategy?: 'none' | 'static' | 'dynamic' | 'dynamicNeverRemove';
  repeatLabel?: boolean;
  /** Points. */
  repeatLabelDistance?: number;
  priority?: number;
  allowOverrun?: boolean;
  removeDuplicates?: string;
}

/** A layer's `drawingInfo`. */
export interface EsriDrawingInfo {
  renderer?: EsriRenderer | null;
  /** 0 (opaque) to 100 (invisible). */
  transparency?: number | null;
  labelingInfo?: LabelClass[] | null;
  showLabels?: boolean;
}

/** The parts of a layer resource (`<service>/<layer>?f=json`) the style depends on. */
export interface EsriLayerInfo {
  drawingInfo?: EsriDrawingInfo | null;
  minScale?: number;
  maxScale?: number;
  definitionExpression?: string | null;
  geometryType?: string;
}
