import { vi } from 'vitest';
import type { Bounds } from '../src';

export const bounds = (west: number, south: number, east: number, north: number): Bounds => ({
  getWest: () => west,
  getSouth: () => south,
  getEast: () => east,
  getNorth: () => north,
});

/** A response as `fetch` resolves it, without a network. */
export const response = (body: Blob | object, status = 200): Response =>
  ({
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    blob: async () => (body instanceof Blob ? body : new Blob([JSON.stringify(body)], { type: 'text/plain' })),
  }) as Response;

export const png = (): Blob => new Blob([new Uint8Array([137, 80, 78, 71])], { type: 'image/png' });

interface PendingRequest {
  url: string;
  signal: AbortSignal | undefined;
  resolve: (response: Response) => void;
}

/**
 * A `fetch` whose answers the test sends. Aborting rejects, as browsers do,
 * unless `answersLate`: then a request answers even after it was aborted.
 */
export const pendingFetch = ({ answersLate = false } = {}) => {
  const requests: PendingRequest[] = [];
  const fetch = vi.fn(
    (url: string, init?: RequestInit) =>
      new Promise<Response>((resolve, reject) => {
        const signal = init?.signal ?? undefined;
        if (!answersLate) signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        requests.push({ url, signal, resolve });
      }),
  );
  vi.stubGlobal('fetch', fetch);
  return { fetch, requests };
};

/** Lets pending promise callbacks run (setImmediate is not faked by the tests). */
export const flush = (): Promise<void> => new Promise((resolve) => setImmediate(resolve));

/** The query of a URL as an object. */
export const query = (url: string): Record<string, string> => Object.fromEntries(new URL(url).searchParams);
