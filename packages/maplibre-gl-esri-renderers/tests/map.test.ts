import { describe, expect, it, vi } from 'vitest';
import type { Map as MapLibreMap } from 'maplibre-gl';
import { addStyleImages, type ImageTarget } from '../src';

// Compile time: a MapLibre map is an image target.
export const fits = (map: MapLibreMap): ImageTarget => map;

const target = (existing: string[] = [], picture = { width: 64, height: 32 }) => {
  const ids = new Set(existing);
  return {
    hasImage: vi.fn((id: string) => ids.has(id)),
    addImage: vi.fn((id: string, _image: unknown, _options?: { pixelRatio?: number }) => void ids.add(id)),
    loadImage: vi.fn(async () => ({ data: picture as ImageBitmap })),
  };
};

describe('addStyleImages', () => {
  it('adds pixels at once at their ratio', async () => {
    const map = target();
    const data = new Uint8Array(4);
    await addStyleImages(map, [{ id: 'hatch', kind: 'pixels', width: 1, height: 1, data, pixelRatio: 2 }]);
    expect(map.addImage).toHaveBeenCalledWith('hatch', { width: 1, height: 1, data }, { pixelRatio: 2 });
  });

  it('loads pictures and scales them to the CSS size they ask for', async () => {
    const map = target();
    await addStyleImages(map, [
      { id: 'wide', kind: 'url', url: 'a.png', width: 16 },
      { id: 'tall', kind: 'url', url: 'b.png', height: 16 },
      { id: 'own', kind: 'url', url: 'c.png' },
    ]);
    expect(map.addImage.mock.calls.map(([id, , options]) => [id, options])).toEqual([
      ['wide', { pixelRatio: 4 }],
      ['tall', { pixelRatio: 2 }],
      ['own', { pixelRatio: 1 }],
    ]);
  });

  it('keeps the images the map already has', async () => {
    const map = target(['hatch', 'pin']);
    await addStyleImages(map, [
      { id: 'hatch', kind: 'pixels', width: 1, height: 1, data: new Uint8Array(4), pixelRatio: 1 },
      { id: 'pin', kind: 'url', url: 'x.png' },
    ]);
    expect(map.addImage).not.toHaveBeenCalled();
    expect(map.loadImage).not.toHaveBeenCalled();
  });
});
