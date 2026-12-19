import type { EsriError } from '../types/esri';

/** An error ArcGIS Server answered with: `code` 498 and 499 are invalid and missing tokens. */
export class ArcGISError extends Error {
  readonly code: number;
  readonly details: string[];

  constructor({ code, message, details }: EsriError) {
    super(`ArcGIS error ${code}: ${message}`);
    this.name = 'ArcGISError';
    this.code = code;
    this.details = details ?? [];
  }
}

const hasError = (body: unknown): body is { error: EsriError } => typeof body === 'object' && body !== null && 'error' in body;

// Errors name the operation without its query string, which may hold a token.
const operation = (url: string): string => url.split('?')[0] ?? url;

const checked = async (url: string, body: string | undefined, signal: AbortSignal | undefined): Promise<Response> => {
  const response = await fetch(url, body === undefined ? { signal } : { method: 'POST', body, headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal });
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${operation(url)}`);
  return response;
};

const throwIfError = (body: unknown): void => {
  if (hasError(body)) throw new ArcGISError(body.error);
};

// Long queries (big where clauses, extents) go as POST: GET URLs have length limits.
const MAX_GET_LENGTH = 2000;

const send = (url: string, params: URLSearchParams, signal: AbortSignal | undefined): Promise<Response> => {
  const query = params.toString();
  return url.length + query.length < MAX_GET_LENGTH ? checked(`${url}?${query}`, undefined, signal) : checked(url, query, signal);
};

export const fetchJSON = async <T>(url: string, params: URLSearchParams, signal?: AbortSignal): Promise<{ body: T; bytes: number }> => {
  const text = await (await send(url, params, signal)).text();
  const body: unknown = JSON.parse(text);
  throwIfError(body);
  return { body: body as T, bytes: text.length };
};

/** A binary answer; ArcGIS answers failures with a JSON error instead. */
export const fetchBinary = async (url: string, params: URLSearchParams, signal?: AbortSignal): Promise<Uint8Array> => {
  const response = await send(url, params, signal);
  const type = response.headers.get('Content-Type') ?? '';
  const buffer = new Uint8Array(await response.arrayBuffer());
  if (type.includes('json') || type.includes('text')) {
    throwIfError(JSON.parse(new TextDecoder().decode(buffer)));
    throw new Error(`Not a binary answer (${type}) from ${operation(url)}`);
  }
  return buffer;
};

export const isAbort = (error: unknown): boolean => error instanceof Error && error.name === 'AbortError';
