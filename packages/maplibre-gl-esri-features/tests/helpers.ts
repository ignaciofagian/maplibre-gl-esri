import { vi } from 'vitest';
import type { Bounds } from '../src';

export const LAYER = 'https://example.com/arcgis/rest/services/Parcels/FeatureServer/0';

export const bounds = (west: number, south: number, east: number, north: number): Bounds => ({
  getWest: () => west,
  getSouth: () => south,
  getEast: () => east,
  getNorth: () => north,
});

/** A response as `fetch` resolves it, without a network. */
export const response = (body: Uint8Array | object, status = 200): Response => {
  const binary = body instanceof Uint8Array;
  const text = binary ? '' : JSON.stringify(body);
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ 'Content-Type': binary ? 'application/x-protobuf' : 'application/json' }),
    text: async () => text,
    arrayBuffer: async () => (binary ? body.slice().buffer : new TextEncoder().encode(text).buffer),
  } as Response;
};

interface PendingRequest {
  url: string;
  init: RequestInit | undefined;
  signal: AbortSignal | undefined;
  resolve: (response: Response) => void;
}

/** A `fetch` whose answers the test sends. Aborting rejects, as browsers do. */
export const pendingFetch = () => {
  const requests: PendingRequest[] = [];
  const fetch = vi.fn(
    (url: string, init?: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        const signal = init?.signal ?? undefined;
        signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        requests.push({ url, init, signal, resolve });
      }),
  );
  vi.stubGlobal('fetch', fetch);
  return { fetch, requests };
};

/** Lets pending promise callbacks run. */
export const flush = async (times = 10): Promise<void> => {
  for (let i = 0; i < times; i++) await new Promise((resolve) => setImmediate(resolve));
};

/** The query of a URL as an object. */
export const query = (url: string): Record<string, string> => Object.fromEntries(new URL(url).searchParams);
