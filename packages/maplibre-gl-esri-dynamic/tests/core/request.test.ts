import { afterEach, describe, expect, it, vi } from 'vitest';
import { ArcGISError, fetchImage, fetchJSON } from '../../src/core/request';
import { png, response } from '../helpers';

const URL_WITH_TOKEN = 'https://host/arcgis/rest/services/A/MapServer/identify?token=secret&f=json';

afterEach(() => vi.unstubAllGlobals());

describe('fetchJSON', () => {
  it('returns the body and passes the signal', async () => {
    const fetch = vi.fn(async () => response({ results: [] }));
    vi.stubGlobal('fetch', fetch);
    const signal = new AbortController().signal;
    await expect(fetchJSON(URL_WITH_TOKEN, signal)).resolves.toEqual({ results: [] });
    expect(fetch).toHaveBeenCalledWith(URL_WITH_TOKEN, { signal });
  });

  it('throws the ArcGIS error a 200 answer carries', async () => {
    vi.stubGlobal('fetch', async () => response({ error: { code: 498, message: 'Invalid Token', details: [] } }));
    const error = await fetchJSON(URL_WITH_TOKEN).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ArcGISError);
    expect(error).toMatchObject({ code: 498, message: 'ArcGIS error 498: Invalid Token', details: [] });
  });

  it('names the operation on HTTP errors, never the token', async () => {
    vi.stubGlobal('fetch', async () => response({}, 500));
    await expect(fetchJSON(URL_WITH_TOKEN)).rejects.toThrow('HTTP 500 from https://host/arcgis/rest/services/A/MapServer/identify');
    await expect(fetchJSON(URL_WITH_TOKEN)).rejects.not.toThrow('secret');
  });
});

describe('fetchImage', () => {
  it('returns images', async () => {
    const image = png();
    vi.stubGlobal('fetch', async () => response(image));
    await expect(fetchImage('https://host/export?f=image')).resolves.toBe(image);
  });

  it('throws the JSON error ArcGIS answers instead of an image', async () => {
    vi.stubGlobal('fetch', async () => response({ error: { code: 400, message: 'Invalid bbox' } }));
    await expect(fetchImage('https://host/export?f=image')).rejects.toMatchObject({ code: 400, details: [] });
  });

  it('throws on anything else that is not an image', async () => {
    vi.stubGlobal('fetch', async () => response(new Blob(['<html>'], { type: 'text/html' })));
    await expect(fetchImage('https://host/export?token=secret')).rejects.toThrow('Not an image (text/html) from https://host/export');
  });
});
