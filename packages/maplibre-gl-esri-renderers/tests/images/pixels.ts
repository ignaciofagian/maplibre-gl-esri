import type { StyleImage } from '../../src/images/style-image';

/** An image as rows of text: # opaque, + partly covered, . empty. */
export const rows = (image: StyleImage): string[] => {
  if (image.kind !== 'pixels') throw new Error('Not a pixel image');
  return Array.from({ length: image.height }, (_, y) =>
    Array.from({ length: image.width }, (_, x) => {
      const alpha = image.data[(y * image.width + x) * 4 + 3]!;
      return alpha > 200 ? '#' : alpha > 0 ? '+' : '.';
    }).join(''),
  );
};

export const pixel = (image: StyleImage, x: number, y: number): number[] => {
  if (image.kind !== 'pixels') throw new Error('Not a pixel image');
  const i = (y * image.width + x) * 4;
  return [...image.data.slice(i, i + 4)];
};
