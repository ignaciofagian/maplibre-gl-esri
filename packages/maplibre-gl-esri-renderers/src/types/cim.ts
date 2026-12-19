/** A CIM color: an [r, g, b, a] array (0–255), or a color object whose last value is alpha 0–100. */
export type CIMColor = number[] | { type: string; values: number[] };

export interface CIMGeometricEffect {
  type: string;
  /** Dashes, in points. */
  dashTemplate?: number[];
  /** Offset, in points. */
  offset?: number;
}

export interface CIMMarkerPlacement {
  type: string;
  stepX?: number;
  stepY?: number;
  gridType?: string;
  placementTemplate?: number[];
  angleToLine?: boolean;
}

export interface CIMPrimitiveOverride {
  type: string;
}

/** Esri JSON geometry inside a vector marker. */
export interface CIMGeometry {
  x?: number;
  y?: number;
  rings?: Array<Array<number[] | CIMCurve>>;
  paths?: Array<Array<number[] | CIMCurve>>;
  curveRings?: Array<Array<number[] | CIMCurve>>;
  curvePaths?: Array<Array<number[] | CIMCurve>>;
}

/** Curve segments: elliptic arc `a`, bezier `b`, circular arc through an interior point `c`. */
export type CIMCurve = { a: Array<number | number[]> } | { b: number[][] } | { c: number[][] };

export interface CIMMarkerGraphic {
  type?: 'CIMMarkerGraphic';
  geometry?: CIMGeometry;
  symbol?: CIMSymbol;
  textString?: string;
}

export interface CIMSymbolLayer {
  type: string;
  enable?: boolean;
  color?: CIMColor | null;
  /** Points. */
  width?: number;
  /** Points. */
  size?: number;
  rotation?: number;
  rotateClockwise?: boolean;
  separation?: number;
  offsetX?: number;
  offsetY?: number;
  capStyle?: 'Butt' | 'Round' | 'Square';
  joinStyle?: 'Bevel' | 'Round' | 'Miter';
  url?: string;
  tintColor?: CIMColor | null;
  anchorPoint?: { x: number; y: number };
  anchorPointUnits?: 'Relative' | 'Absolute';
  frame?: { xmin: number; ymin: number; xmax: number; ymax: number };
  respectFrame?: boolean;
  markerGraphics?: CIMMarkerGraphic[];
  markerPlacement?: CIMMarkerPlacement;
  effects?: CIMGeometricEffect[];
  lineSymbol?: CIMSymbol;
  /** CIM 1.x fills and strokes: their paint. */
  pattern?: { type: string; color?: CIMColor | null };
  colorRamp?: { type: string; fromColor?: CIMColor; toColor?: CIMColor; colorRamps?: Array<{ fromColor?: CIMColor; toColor?: CIMColor }> };
  /** Character markers: the glyph's code point and font. */
  characterIndex?: number;
  fontFamilyName?: string;
  symbol?: CIMSymbol;
}

export interface CIMSymbol {
  type: string;
  symbolLayers?: CIMSymbolLayer[];
}

export interface CIMTextSymbol extends CIMSymbol {
  type: 'CIMTextSymbol';
  fontFamilyName?: string;
  fontStyleName?: string;
  /** Points. */
  height?: number;
  /** Points. */
  haloSize?: number;
  haloSymbol?: CIMSymbol;
  symbol?: CIMSymbol;
  offsetX?: number;
  offsetY?: number;
  angle?: number;
  horizontalAlignment?: 'Left' | 'Right' | 'Center' | 'Justify';
  verticalAlignment?: 'Top' | 'Center' | 'Baseline' | 'Bottom';
}

/** What a layer answers with `returnAdvancedSymbols=true` (ArcGIS Pro symbology). */
export interface CIMSymbolReference {
  type: 'CIMSymbolReference';
  symbol?: CIMSymbol | CIMTextSymbol;
  primitiveOverrides?: CIMPrimitiveOverride[];
  scaleDependentSizeVariation?: Array<{ type?: string; scale: number; size: number }>;
  /** Scale denominators the symbol draws between (0 or none: unbounded), as a class's primary or alternate symbol. */
  minScale?: number;
  maxScale?: number;
}
