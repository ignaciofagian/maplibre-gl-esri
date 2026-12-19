/** An image a style refers to, to give to `map.addImage` (see `addStyleImages`). */
export type StyleImage =
  | { id: string; kind: 'pixels'; width: number; height: number; data: Uint8Array; pixelRatio: number }
  /** A picture to load, shown `width` or `height` CSS pixels (its own size when neither). */
  | { id: string; kind: 'url'; url: string; width?: number; height?: number };

/** The images of one conversion, created once per distinct content. */
export class ImageRegistry {
  readonly #prefix: string;
  readonly #byKey = new Map<string, StyleImage>();

  constructor(prefix: string) {
    this.#prefix = prefix;
  }

  /** The id of the image for `key`, created by `create` the first time. */
  add(key: string, create: (id: string) => StyleImage): string {
    const existing = this.#byKey.get(key);
    if (existing) return existing.id;
    const image = create(`${this.#prefix}-image-${this.#byKey.size}`);
    this.#byKey.set(key, image);
    return image.id;
  }

  /** The image this registry created with `id`. */
  get(id: string): StyleImage | undefined {
    return this.images.find((image) => image.id === id);
  }

  get images(): StyleImage[] {
    return [...this.#byKey.values()];
  }
}
