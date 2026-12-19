import type { StyleImage } from './images/style-image';

type Pixels = { width: number; height: number; data: Uint8Array | Uint8ClampedArray };

/**
 * The part of a MapLibre `Map` that images need. Structural on purpose: any
 * MapLibre GL JS from v4 on fits, without this package importing it.
 */
export interface ImageTarget {
  hasImage(id: string): boolean;
  addImage(id: string, image: Pixels | HTMLImageElement | ImageBitmap, options?: { pixelRatio?: number }): unknown;
  loadImage(url: string): Promise<{ data: HTMLImageElement | ImageBitmap }>;
}

/** The pixel ratio that shows a picture at the CSS size it asks for. */
const pictureRatio = (image: Extract<StyleImage, { kind: 'url' }>, picture: { width: number; height: number }): number => {
  if (image.width) return picture.width / image.width;
  if (image.height) return picture.height / image.height;
  return 1;
};

/** Adds the images a style needs (pixels at once, pictures once loaded); ones the map already has are kept. */
export const addStyleImages = async (map: ImageTarget, images: StyleImage[]): Promise<void> => {
  await Promise.all(
    images.map(async (image) => {
      if (map.hasImage(image.id)) return;
      if (image.kind === 'pixels') {
        map.addImage(image.id, { width: image.width, height: image.height, data: image.data }, { pixelRatio: image.pixelRatio });
        return;
      }
      const { data } = await map.loadImage(image.url);
      if (!map.hasImage(image.id)) map.addImage(image.id, data, { pixelRatio: pictureRatio(image, data) });
    }),
  );
};
