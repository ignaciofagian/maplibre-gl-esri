// A minimal protocol buffers reader: the wire types Esri's FeatureCollection uses.

export const WIRE_VARINT = 0;
export const WIRE_FIXED64 = 1;
export const WIRE_BYTES = 2;
export const WIRE_FIXED32 = 5;

const TWO_63 = 2 ** 63;
const utf8 = new TextDecoder();

/** A zigzag-encoded integer (`sint32`, `sint64`) decoded. */
export const zigzag = (n: number): number => (n % 2 === 0 ? n / 2 : -(n + 1) / 2);

export class ProtobufReader {
  readonly #bytes: Uint8Array;
  readonly #view: DataView;
  readonly #end: number;
  #pos: number;

  constructor(bytes: Uint8Array, start = 0, end = bytes.length) {
    this.#bytes = bytes;
    this.#view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    this.#pos = start;
    this.#end = end;
  }

  get done(): boolean {
    return this.#pos >= this.#end;
  }

  /** The next field number and wire type. */
  tag(): { field: number; wire: number } {
    const tag = this.varint();
    return { field: Math.floor(tag / 8), wire: tag % 8 };
  }

  /** An unsigned varint as a number: exact up to 2^53, which covers ids, counts and coordinates. */
  varint(): number {
    const bytes = this.#bytes;
    let byte = this.#byte(bytes);
    let result = byte & 0x7f;
    if (byte < 0x80) return result;
    byte = this.#byte(bytes);
    result |= (byte & 0x7f) << 7;
    if (byte < 0x80) return result;
    byte = this.#byte(bytes);
    result |= (byte & 0x7f) << 14;
    if (byte < 0x80) return result;
    byte = this.#byte(bytes);
    result = (result | ((byte & 0x7f) << 21)) >>> 0;
    if (byte < 0x80) return result;
    let shift = 2 ** 28;
    do {
      byte = this.#byte(bytes);
      result += (byte & 0x7f) * shift;
      shift *= 128;
    } while (byte >= 0x80);
    return result;
  }

  /** `int64` and `int32`: negative values come as ten-byte two's complement. */
  int64(): number {
    const start = this.#pos;
    const value = this.varint();
    if (value < TWO_63) return value;
    let bits = 0n;
    for (let i = this.#pos - 1; i >= start; i--) bits = (bits << 7n) | BigInt(this.#bytes[i]! & 0x7f);
    return Number(BigInt.asIntN(64, bits));
  }

  sint(): number {
    return zigzag(this.varint());
  }

  double(): number {
    return this.#view.getFloat64(this.#advance(8), true);
  }

  float(): number {
    return this.#view.getFloat32(this.#advance(4), true);
  }

  bool(): boolean {
    return this.varint() !== 0;
  }

  string(): string {
    const length = this.varint();
    const start = this.#advance(length);
    return utf8.decode(this.#bytes.subarray(start, start + length));
  }

  /** A length-delimited message, read with its own reader. */
  message(): ProtobufReader {
    const length = this.varint();
    const start = this.#advance(length);
    return new ProtobufReader(this.#bytes, start, start + length);
  }

  /** Packed unsigned varints, or a single one when the writer did not pack them. */
  packedVarints(wire: number, into: number[]): number[] {
    if (wire !== WIRE_BYTES) {
      into.push(this.varint());
      return into;
    }
    const length = this.varint();
    const end = this.#pos + length;
    while (this.#pos < end) into.push(this.varint());
    return into;
  }

  /** Packed zigzag varints (`sint64`). */
  packedSints(wire: number, into: number[]): number[] {
    if (wire !== WIRE_BYTES) {
      into.push(this.sint());
      return into;
    }
    const length = this.varint();
    const end = this.#pos + length;
    while (this.#pos < end) into.push(zigzag(this.varint()));
    return into;
  }

  skip(wire: number): void {
    if (wire === WIRE_VARINT) this.varint();
    else if (wire === WIRE_FIXED64) this.#advance(8);
    else if (wire === WIRE_BYTES) this.#advance(this.varint());
    else if (wire === WIRE_FIXED32) this.#advance(4);
    else throw new Error(`Unsupported protobuf wire type ${wire}`);
  }

  #byte(bytes: Uint8Array): number {
    if (this.#pos >= this.#end) throw new RangeError('Truncated protobuf message');
    return bytes[this.#pos++]!;
  }

  #advance(length: number): number {
    const start = this.#pos;
    if (start + length > this.#end) throw new RangeError('Truncated protobuf message');
    this.#pos += length;
    return start;
  }
}
