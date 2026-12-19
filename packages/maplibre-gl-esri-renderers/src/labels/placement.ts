import type { Constant } from '../core/expression';

type Anchor = 'center' | 'left' | 'right' | 'top' | 'bottom' | 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';

export interface Placement {
  layout: Record<string, Constant>;
  /** Ems the label moves from its anchor, y down. */
  shift: [number, number];
}

const GAP = 0.5;

const point = (anchor: Anchor, x: number, y: number): Placement => ({ layout: { 'text-anchor': anchor }, shift: [x * GAP, y * GAP] });
const along = (y: number): Placement => ({ layout: { 'symbol-placement': 'line', 'text-rotation-alignment': 'map' }, shift: [0, y * 2 * GAP] });

/** Each ArcGIS label placement, by its short name (`esriServerPointLabelPlacementAboveRight` is `above-right`). */
const PLACEMENTS: Record<string, Placement> = {
  'above-left': point('bottom-right', -1, -1),
  'above-center': point('bottom', 0, -1),
  'above-right': point('bottom-left', 1, -1),
  'center-left': point('right', -1, 0),
  'center-center': point('center', 0, 0),
  'center-right': point('left', 1, 0),
  'below-left': point('top-right', -1, 1),
  'below-center': point('top', 0, 1),
  'below-right': point('top-left', 1, 1),
  'always-horizontal': point('center', 0, 0),
  'above-along': along(-1),
  'center-along': along(0),
  'below-along': along(1),
};

/** `esriServerLinePlacementAboveAlong` and `above-along` are both `above-along`. */
export const placementName = (placement: string): string =>
  placement
    .replace(/^esriServer(?:Point|Line|Polygon)(?:Label)?Placement/, '')
    .replace(/([a-z])([A-Z])/g, '$1-$2')
    .toLowerCase();

const LINE_FALLBACK = /^(above|center|below)-(start|end|before|after)$/;

/** The placement for an ArcGIS placement name: line placements at the start or end are drawn along the line. */
export const labelPlacement = (placement: string | undefined): Placement | null => {
  if (!placement) return null;
  const name = placementName(placement);
  const known = PLACEMENTS[name];
  if (known) return known;
  const line = LINE_FALLBACK.exec(name);
  return line ? (PLACEMENTS[`${line[1]}-along`] ?? null) : null;
};
