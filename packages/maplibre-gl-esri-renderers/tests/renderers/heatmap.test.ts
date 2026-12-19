import { describe, expect, it } from 'vitest';
import { drawingInfoToStyle } from '../../src';
import { OPTIONS, paintOf, validate } from '../helpers';

describe('heatmap renderer', () => {
  it('a heatmap layer with the renderer colors, weighted by its field', () => {
    const { layers } = drawingInfoToStyle(
      {
        renderer: {
          type: 'heatmap',
          field: 'CASOS',
          blurRadius: 10,
          colorStops: [
            { ratio: 0, color: [0, 0, 255, 0] },
            { ratio: 0, color: [0, 0, 255, 0] },
            { ratio: 0.5, color: [0, 255, 0, 255] },
            { ratio: 1, color: [255, 0, 0, 255] },
          ],
        },
      },
      OPTIONS,
    );
    expect(validate(layers)).toEqual([]);
    expect(layers[0]).toMatchObject({ type: 'heatmap', paint: { 'heatmap-radius': 24, 'heatmap-weight': ['max', 0, ['to-number', ['get', 'CASOS']]] } });
    expect(paintOf(layers[0])['heatmap-color']).toEqual(['interpolate', ['linear'], ['heatmap-density'], 0, 'rgba(0, 0, 255, 0)', 0.5, 'rgba(0, 255, 0, 1)', 1, 'rgba(255, 0, 0, 1)']);
  });

  it('renderers it cannot draw are reported', () => {
    expect(drawingInfoToStyle({ renderer: { type: 'pieChart' } }, OPTIONS)).toEqual({ layers: [], images: [], warnings: ['Renderer type pieChart is not supported.'] });
  });
});
