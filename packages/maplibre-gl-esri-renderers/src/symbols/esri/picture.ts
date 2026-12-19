import type { Context } from '../../core/context';

interface Picture {
  imageData?: string;
  contentType?: string;
  url?: string;
}

export interface PictureSize {
  width?: number;
  height?: number;
}

/** The id of a picture's image, shown at `size` CSS pixels; null without image. */
export const pictureImage = ({ imageData, contentType, url }: Picture, size: PictureSize, context: Context): string | null => {
  const source = imageData ? `data:${contentType || 'image/png'};base64,${imageData}` : url;
  if (!source) return null;
  return context.images.add(`picture:${size.width ?? ''}:${size.height ?? ''}:${source}`, (id) => ({ id, kind: 'url', url: source, ...size }));
};
