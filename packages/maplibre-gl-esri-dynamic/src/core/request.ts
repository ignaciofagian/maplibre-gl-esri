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

const checkStatus = (response: Response, url: string): void => {
  if (!response.ok) throw new Error(`HTTP ${response.status} from ${operation(url)}`);
};

const parseJSON = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
};

export const fetchJSON = async <T>(url: string, signal?: AbortSignal): Promise<T> => {
  const response = await fetch(url, { signal });
  checkStatus(response, url);
  const body: unknown = await response.json();
  if (hasError(body)) throw new ArcGISError(body.error);
  return body as T;
};

/** An image; ArcGIS answers failures to `f=image` with a JSON error instead. */
export const fetchImage = async (url: string, signal?: AbortSignal, init: RequestInit = {}): Promise<Blob> => {
  const response = await fetch(url, { ...init, signal });
  checkStatus(response, url);
  const blob = await response.blob();
  if (blob.type.startsWith('image/')) return blob;
  const body = parseJSON(await blob.text());
  if (hasError(body)) throw new ArcGISError(body.error);
  throw new Error(`Not an image (${blob.type || 'no content type'}) from ${operation(url)}`);
};
