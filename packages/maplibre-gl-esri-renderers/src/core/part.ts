import type { Constant } from './expression';

/** How a part draws: each kind becomes one MapLibre layer type. */
export type PartKind = 'fill' | 'pattern' | 'line' | 'circle' | 'icon' | 'text';

/** What a part is to its symbol; visual variables pick parts by role. */
export type PartRole = 'fill' | 'outline' | 'stroke' | 'marker' | 'text';

type Properties = Record<string, Constant>;

/**
 * One drawable piece of a symbol (a fill, a stroke, a marker...). A symbol is
 * a list of parts, bottom first; parts of every class are merged into layers.
 */
export interface Part {
  kind: PartKind;
  role: PartRole;
  /** May differ from class to class within a layer. */
  paint: Properties;
  layout: Properties;
  /** Must be the same for every feature of a layer (MapLibre cannot vary them by feature): they split layers. */
  fixed?: { paint?: Properties; layout?: Properties };
  /** A marker's size in CSS pixels, for size visual variables. */
  size?: number;
}
