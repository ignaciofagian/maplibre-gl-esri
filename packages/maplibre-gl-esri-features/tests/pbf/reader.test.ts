import { describe, expect, it } from 'vitest';
import { ProtobufReader, WIRE_BYTES, WIRE_FIXED32, WIRE_FIXED64, WIRE_VARINT, zigzag } from '../../src/pbf/reader';
import { ProtobufWriter } from './writer';

describe('ProtobufReader', () => {
  it('reads varints of every length, exactly up to 2^53', () => {
    for (const value of [0, 1, 127, 128, 300, 2 ** 21, 2 ** 28 + 5, 2 ** 32 + 7, 2 ** 53 - 1]) {
      expect(new ProtobufReader(new ProtobufWriter().varint(value).finish()).varint()).toBe(value);
    }
  });

  it('decodes zigzag', () => {
    expect([0, 1, 2, 3, 4, 2 ** 40 + 1].map(zigzag)).toEqual([0, -1, 1, -2, 2, -(2 ** 39) - 1]);
  });

  it('reads negative int64 as ten-byte two’s complement', () => {
    const bytes = new Uint8Array([0xfe, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0x01]);
    expect(new ProtobufReader(bytes).int64()).toBe(-2);
  });

  it('reads tags, doubles, floats, strings and nested messages', () => {
    const bytes = new ProtobufWriter().double(1, 1.5).float(2, 0.25).string(3, 'Zoné').message(4, (m) => m.uint(1, 9)).finish();
    const reader = new ProtobufReader(bytes);
    expect(reader.tag()).toEqual({ field: 1, wire: WIRE_FIXED64 });
    expect(reader.double()).toBe(1.5);
    expect(reader.tag()).toEqual({ field: 2, wire: WIRE_FIXED32 });
    expect(reader.float()).toBe(0.25);
    expect(reader.tag()).toEqual({ field: 3, wire: WIRE_BYTES });
    expect(reader.string()).toBe('Zoné');
    reader.tag();
    const inner = reader.message();
    expect(inner.tag()).toEqual({ field: 1, wire: WIRE_VARINT });
    expect(inner.varint()).toBe(9);
    expect(inner.done).toBe(true);
    expect(reader.done).toBe(true);
  });

  it('reads packed and unpacked repeated fields', () => {
    const packed = new ProtobufReader(new ProtobufWriter().packedSints(3, [5, -3, 300, -70000]).finish());
    expect(packed.packedSints(packed.tag().wire, [])).toEqual([5, -3, 300, -70000]);
    const single = new ProtobufReader(new ProtobufWriter().sint(3, -4).finish());
    expect(single.packedSints(single.tag().wire, [1])).toEqual([1, -4]);
    const lengths = new ProtobufReader(new ProtobufWriter().packedUints(2, [4, 130]).finish());
    expect(lengths.packedVarints(lengths.tag().wire, [])).toEqual([4, 130]);
  });

  it('skips unknown fields of every wire type', () => {
    const bytes = new ProtobufWriter().uint(1, 300).double(2, 1).string(3, 'x').float(4, 1).uint(5, 7).finish();
    const reader = new ProtobufReader(bytes);
    for (let i = 0; i < 4; i++) reader.skip(reader.tag().wire);
    reader.tag();
    expect(reader.varint()).toBe(7);
  });

  it('refuses truncated messages', () => {
    const bytes = new ProtobufWriter().string(1, 'abcdef').finish().subarray(0, 4);
    const reader = new ProtobufReader(bytes);
    reader.tag();
    expect(() => reader.string()).toThrow(RangeError);
  });
});
