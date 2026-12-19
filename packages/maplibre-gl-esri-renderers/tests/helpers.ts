import { createExpression, featureFilter, validateStyleMin, type FilterSpecification, type LayerSpecification, type StyleSpecification } from '@maplibre/maplibre-gl-style-spec';
import { createContext, type Context } from '../src/core/context';

const SOURCE = 'source';

export const OPTIONS = { source: SOURCE, id: 'layer' };

type Properties = Record<string, string | number | boolean | null>;

const feature = (properties: Properties) => ({ type: 1 as const, properties });

/** What MapLibre's style validator says about the layers: [] when they are valid. */
export const validate = (layers: LayerSpecification[]): string[] =>
  validateStyleMin({
    version: 8,
    glyphs: 'https://example.com/fonts/{fontstack}/{range}.pbf',
    sources: { [SOURCE]: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } },
    layers,
  } as StyleSpecification).map((error) => error.message);

const COLOR = { type: 'color', 'property-type': 'data-driven', expression: { interpolated: true, parameters: ['zoom', 'feature'] }, transition: false } as const;

/** A property value or expression as MapLibre evaluates it for a feature (`color` for color properties). */
export const evaluate = (value: unknown, properties: Properties = {}, zoom = 10, type?: 'color'): unknown => {
  const parsed = createExpression(value, type === 'color' ? (COLOR as unknown as Parameters<typeof createExpression>[1]) : null);
  if (parsed.result === 'error') throw new Error(parsed.value.map((error) => error.message).join('; '));
  return parsed.value.evaluate({ zoom }, feature(properties));
};

/** Whether a filter keeps a feature, as MapLibre decides it. */
export const keeps = (filter: FilterSpecification | undefined, properties: Properties, zoom = 10): boolean =>
  filter === undefined || featureFilter(filter).filter({ zoom }, feature(properties));

export const testContext = (): { context: Context; warnings: Set<string> } => createContext('layer');

export const paintOf = (layer: LayerSpecification | undefined): Record<string, unknown> => (layer && 'paint' in layer ? ((layer.paint ?? {}) as Record<string, unknown>) : {});
export const layoutOf = (layer: LayerSpecification | undefined): Record<string, unknown> => (layer && 'layout' in layer ? ((layer.layout ?? {}) as Record<string, unknown>) : {});
export const filterOf = (layer: LayerSpecification | undefined): FilterSpecification | undefined => (layer && 'filter' in layer ? layer.filter : undefined);
