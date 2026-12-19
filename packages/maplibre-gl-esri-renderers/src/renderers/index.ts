import type { Context } from '../core/context';
import type { LayerBase, LayerContent } from '../layers/base';
import { byKind, classifiedLayers } from '../layers/classified';
import { scaleBands } from '../layers/scale-bands';
import { applyVisualVariables } from '../layers/visual-variables';
import type { ClassBreaksRenderer, EsriRenderer, HeatmapRenderer, SimpleRenderer, UniqueValueRenderer, VisualVariable } from '../types/esri';
import { classBreaksClassifier } from './class-breaks';
import type { ScaledClassifier } from './classifier';
import { heatmapLayer } from './heatmap';
import { simpleClassifier } from './simple';
import { uniqueValueClassifier } from './unique-value';

type ClassRenderer = SimpleRenderer | UniqueValueRenderer | ClassBreaksRenderer;

/** The legacy `rotationExpression` (`[FIELD]`) as a rotation visual variable. */
const legacyRotation = (renderer: ClassRenderer): VisualVariable[] => {
  const field = renderer.rotationExpression?.match(/^\s*\[([^\]]+)\]\s*$/)?.[1];
  return field ? [{ type: 'rotationInfo', field, rotationType: renderer.rotationType ?? 'geographic' }] : [];
};

/** The layers of each scale band, merged into drawing order. */
const classLayers = (classifier: ScaledClassifier, renderer: ClassRenderer, id: string, base: LayerBase, context: Context): LayerContent[] =>
  scaleBands(classifier)
    .flatMap((band) => {
      const layers = classifiedLayers(band.classifier, band.key ? `${id}-${band.key}` : id);
      applyVisualVariables([...legacyRotation(renderer), ...(renderer.visualVariables ?? [])], layers, band.classifier, base.opacity, context);
      return layers.map(({ group, content }) => ({ group, content: { ...content, ...band.zooms } }));
    })
    .sort((a, b) => byKind(a.group, b.group))
    .map(({ content }) => content);

type Converters = {
  simple: (renderer: SimpleRenderer, base: LayerBase, context: Context) => LayerContent[];
  uniqueValue: (renderer: UniqueValueRenderer, base: LayerBase, context: Context) => LayerContent[];
  classBreaks: (renderer: ClassBreaksRenderer, base: LayerBase, context: Context) => LayerContent[];
  heatmap: (renderer: HeatmapRenderer, base: LayerBase, context: Context) => LayerContent[];
};

/** One converter per renderer type: to support a new type, add it here. */
const CONVERTERS: Converters = {
  simple: (renderer, base, context) => classLayers(simpleClassifier(renderer, context), renderer, base.id, base, context),
  uniqueValue: (renderer, base, context) => classLayers(uniqueValueClassifier(renderer, context), renderer, base.id, base, context),
  classBreaks: (renderer, base, context) => {
    const background: SimpleRenderer = { type: 'simple', symbol: renderer.backgroundFillSymbol };
    return [
      ...(renderer.backgroundFillSymbol ? classLayers(simpleClassifier(background, context), background, `${base.id}-background`, base, context) : []),
      ...classLayers(classBreaksClassifier(renderer, context), renderer, base.id, base, context),
    ];
  },
  heatmap: (renderer, base) => [heatmapLayer(renderer, base.id)],
};

export const rendererLayers = (renderer: EsriRenderer, base: LayerBase, context: Context): LayerContent[] => {
  const convert = CONVERTERS[renderer.type as keyof Converters] as ((renderer: EsriRenderer, base: LayerBase, context: Context) => LayerContent[]) | undefined;
  if (convert) return convert(renderer, base, context);
  context.warn(`Renderer type ${renderer.type} is not supported.`);
  return [];
};
