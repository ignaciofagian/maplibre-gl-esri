import { inflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { base64, crc32, encodePng } from '../../src/legend/png';

interface Chunk {
  type: string;
  data: Uint8Array;
  crc: number;
}

const chunks = (png: Uint8Array): Chunk[] => {
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength);
  const result: Chunk[] = [];
  for (let at = 8; at < png.length; ) {
    const length = view.getUint32(at);
    const type = String.fromCharCode(...png.subarray(at + 4, at + 8));
    result.push({ type, data: png.subarray(at + 8, at + 8 + length), crc: view.getUint32(at + 8 + length) });
    at += 12 + length;
  }
  return result;
};

const pixels = (width: number, height: number): Uint8Array => Uint8Array.from({ length: width * height * 4 }, (_, i) => (i * 37) % 256);

describe('PNG encoder', () => {
  it('CRC-32 matches the standard check value', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    expect(crc32(new TextEncoder().encode('IEND'))).toBe(0xae426082);
  });

  it('signature, IHDR (RGBA, 8 bits), IDAT and IEND, each with its CRC', () => {
    const png = encodePng(3, 2, pixels(3, 2));
    expect([...png.subarray(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const parts = chunks(png);
    expect(parts.map((part) => part.type)).toEqual(['IHDR', 'IDAT', 'IEND']);
    for (const part of parts) {
      const typed = new Uint8Array(4 + part.data.length);
      typed.set(new TextEncoder().encode(part.type));
      typed.set(part.data, 4);
      expect(part.crc).toBe(crc32(typed));
    }
    const header = new DataView(parts[0]!.data.buffer, parts[0]!.data.byteOffset, 13);
    expect([header.getUint32(0), header.getUint32(4), ...parts[0]!.data.subarray(8)]).toEqual([3, 2, 8, 6, 0, 0, 0]);
  });

  it('zlib inflates the data back to filtered rows of the pixels', () => {
    const data = pixels(3, 2);
    const idat = chunks(encodePng(3, 2, data)).find((part) => part.type === 'IDAT')!;
    const rows = inflateSync(idat.data);
    expect([...rows]).toEqual([0, ...data.subarray(0, 12), 0, ...data.subarray(12)]);
  });

  it('splits data over 65535 bytes into several stored blocks', () => {
    const data = pixels(200, 100);
    const idat = chunks(encodePng(200, 100, data)).find((part) => part.type === 'IDAT')!;
    expect(inflateSync(idat.data).length).toBe(100 * (200 * 4 + 1));
  });

  it('base64 as btoa writes it', () => {
    expect(base64(new TextEncoder().encode('legend'))).toBe('bGVnZW5k');
  });
});
