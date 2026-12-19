import { describe, expect, it } from 'vitest';
import { quantizationParameters } from '../../src/query/quantization';

describe('quantizationParameters', () => {
  it('asks for view quantization on the tile, a pixel of the tier wide', () => {
    expect(quantizationParameters({ xmin: 0, ymin: -10, xmax: 10, ymax: 0 }, 0.5)).toEqual({
      mode: 'view',
      originPosition: 'upperLeft',
      tolerance: 0.5,
      extent: { xmin: 0, ymin: -10, xmax: 10, ymax: 0, spatialReference: { wkid: 3857 } },
    });
  });
});
