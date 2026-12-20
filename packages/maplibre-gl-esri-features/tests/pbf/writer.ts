// A protobuf writer for tests: builds FeatureCollection answers by hand.

export class ProtobufWriter {
  readonly #bytes: number[] = [];

  varint(value: number): this {
    let n = value;
    while (n >= 0x80) {
      this.#bytes.push((n % 0x80) | 0x80);
      n = Math.floor(n / 0x80);
    }
    this.#bytes.push(n);
    return this;
  }

  tag(field: number, wire: number): this {
    return this.varint(field * 8 + wire);
  }

  uint(field: number, value: number): this {
    return this.tag(field, 0).varint(value);
  }

  sint(field: number, value: number): this {
    return this.tag(field, 0).varint(zigzag(value));
  }

  double(field: number, value: number): this {
    const bytes = new Uint8Array(8);
    new DataView(bytes.buffer).setFloat64(0, value, true);
    this.tag(field, 1).#bytes.push(...bytes);
    return this;
  }

  float(field: number, value: number): this {
    const bytes = new Uint8Array(4);
    new DataView(bytes.buffer).setFloat32(0, value, true);
    this.tag(field, 5).#bytes.push(...bytes);
    return this;
  }

  string(field: number, value: string): this {
    return this.bytes(field, new TextEncoder().encode(value));
  }

  bytes(field: number, value: Uint8Array): this {
    this.tag(field, 2).varint(value.length).#bytes.push(...value);
    return this;
  }

  message(field: number, build: (writer: ProtobufWriter) => unknown): this {
    const inner = new ProtobufWriter();
    build(inner);
    return this.bytes(field, inner.finish());
  }

  packedUints(field: number, values: readonly number[]): this {
    const inner = new ProtobufWriter();
    values.forEach((value) => inner.varint(value));
    return this.bytes(field, inner.finish());
  }

  packedSints(field: number, values: readonly number[]): this {
    return this.packedUints(field, values.map(zigzag));
  }

  finish(): Uint8Array {
    return new Uint8Array(this.#bytes);
  }
}

const zigzag = (n: number): number => (n >= 0 ? n * 2 : -n * 2 - 1);

export interface SyntheticFeature {
  attributes: readonly (string | number | boolean | null)[];
  lengths?: readonly number[];
  /** Absolute integer coordinates, x and y interleaved: the writer delta-encodes them per part. */
  coords?: readonly number[];
}

export interface SyntheticResult {
  objectIdFieldName?: string;
  geometryType?: number;
  exceededTransferLimit?: boolean;
  wkid?: number;
  transform?: { origin: number; scale: [number, number]; translate: [number, number] };
  fields: readonly string[];
  features: readonly SyntheticFeature[];
}

const deltas = (coords: readonly number[], lengths: readonly number[]): number[] => {
  const out: number[] = [];
  let index = 0;
  for (const length of lengths.length > 0 ? lengths : [coords.length / 2]) {
    let x = 0;
    let y = 0;
    for (let i = 0; i < length; i++, index += 2) {
      out.push(coords[index]! - x, coords[index + 1]! - y);
      x = coords[index]!;
      y = coords[index + 1]!;
    }
  }
  return out;
};

const writeValue = (writer: ProtobufWriter, value: string | number | boolean | null): void => {
  if (value === null) writer.uint(10, 1);
  else if (typeof value === 'string') writer.string(1, value);
  else if (typeof value === 'boolean') writer.uint(9, value ? 1 : 0);
  else if (Number.isInteger(value) && value >= 0) writer.uint(5, value);
  else if (Number.isInteger(value)) writer.sint(4, value);
  else writer.double(3, value);
};

/** A `FeatureCollectionPBuffer` with a feature result, as ArcGIS Server writes one. */
export const encodeFeatureCollection = (result: SyntheticResult): Uint8Array =>
  new ProtobufWriter()
    .string(1, '1.0')
    .message(2, (query) =>
      query.message(1, (writer) => {
        writer.string(1, result.objectIdFieldName ?? 'OBJECTID');
        // Proto3 leaves out fields at their default value, as ArcGIS Server does with points.
        const geometryType = result.geometryType ?? 3;
        if (geometryType !== 0) writer.uint(7, geometryType);
        writer.message(8, (sr) => sr.uint(1, result.wkid ?? 102100).uint(2, result.wkid === undefined ? 3857 : result.wkid));
        if (result.exceededTransferLimit) writer.uint(9, 1);
        const transform = result.transform;
        if (transform) {
          writer.message(12, (t) =>
            t
              .uint(1, transform.origin)
              .message(2, (scale) => scale.double(1, transform.scale[0]).double(2, transform.scale[1]))
              .message(3, (translate) => translate.double(1, transform.translate[0]).double(2, transform.translate[1])),
          );
        }
        result.fields.forEach((name) => writer.message(13, (field) => field.string(1, name).uint(2, 4)));
        for (const feature of result.features) {
          writer.message(15, (f) => {
            feature.attributes.forEach((value) => f.message(1, (v) => writeValue(v, value)));
            if (feature.coords) {
              const lengths = feature.lengths ?? [];
              f.message(2, (geometry) => {
                if (lengths.length > 0) geometry.packedUints(2, lengths);
                geometry.packedSints(3, deltas(feature.coords!, lengths));
              });
            }
          });
        }
      }),
    )
    .finish();
