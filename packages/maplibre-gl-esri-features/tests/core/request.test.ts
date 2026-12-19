import { afterEach, describe, expect, it, vi } from 'vitest';
import { ArcGISError, fetchBinary, fetchJSON, isAbort } from '../../src/core/request';
import { LAYER, response } from '../helpers';

afterEach(() => vi.unstubAllGlobals());

describe('request', () => {
  it('reads JSON and its size', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => response({ count: 3 })));
    await expect(fetchJSON(LAYER, new URLSearchParams({ f: 'json' }))).resolves.toEqual({ body: { count: 3 }, bytes: 11 });
  });

  it('throws the errors ArcGIS answers with status 200', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => response({ error: { code: 498, message: 'Invalid token.' } })));
    const error = await fetchJSON(LAYER, new URLSearchParams()).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ArcGISError);
    expect(error).toMatchObject({ code: 498, message: 'ArcGIS error 498: Invalid token.' });
  });

  it('answers binary bodies, and throws the JSON errors sent instead of them', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => response(new Uint8Array([1, 2, 3]))));
    await expect(fetchBinary(LAYER, new URLSearchParams())).resolves.toEqual(new Uint8Array([1, 2, 3]));
    vi.stubGlobal('fetch', vi.fn(async () => response({ error: { code: 400, message: 'Invalid query' } })));
    await expect(fetchBinary(LAYER, new URLSearchParams())).rejects.toThrow('ArcGIS error 400');
  });

  it('names the operation without its query in HTTP errors, so tokens stay out of logs', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => response({}, 500)));
    await expect(fetchJSON(`${LAYER}/query`, new URLSearchParams({ token: 'secret' }))).rejects.toThrow(`HTTP 500 from ${LAYER}/query`);
  });

  it('sends long queries as POST', async () => {
    const fetch = vi.fn(async () => response({}));
    vi.stubGlobal('fetch', fetch);
    await fetchJSON(LAYER, new URLSearchParams({ where: 'x'.repeat(3000) }));
    expect(fetch).toHaveBeenCalledWith(LAYER, expect.objectContaining({ method: 'POST', body: `where=${'x'.repeat(3000)}` }));
    await fetchJSON(LAYER, new URLSearchParams({ where: '1=1' }));
    expect(fetch).toHaveBeenLastCalledWith(`${LAYER}?where=1%3D1`, expect.not.objectContaining({ method: 'POST' }));
  });

  it('tells aborts apart', () => {
    expect(isAbort(new DOMException('Aborted', 'AbortError'))).toBe(true);
    expect(isAbort(new Error('HTTP 500'))).toBe(false);
  });
});
