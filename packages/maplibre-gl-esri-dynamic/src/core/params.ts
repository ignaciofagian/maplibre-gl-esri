/** Epoch milliseconds or a date. */
export type TimeInstant = number | Date;

/** An instant, or an extent where `null` leaves that end open. */
export type TimeValue = TimeInstant | readonly [TimeInstant | null, TimeInstant | null];

export type ParamValue = string | number | boolean;

/** Parameters every MapServer operation of this package takes. */
export interface ServiceOptions {
  /** A `where` clause per layer id, drawn or identified as if it were the layer's definition expression. */
  layerDefs?: Readonly<Record<number, string>>;
  /** For time-aware layers. */
  time?: TimeValue;
  token?: string;
  /** Any other parameter of the operation; these win over the ones this package sets. */
  params?: Readonly<Record<string, ParamValue>>;
}

const epoch = (instant: TimeInstant | null): string => (instant === null ? 'null' : String(instant.valueOf()));

export const timeParam = (time: TimeValue): string => (typeof time === 'number' || time instanceof Date ? epoch(time) : time.map(epoch).join(','));

/** Layer ids for a `layers` parameter; an empty list becomes `-1`, which matches no layer. */
export const layerIds = (layers: readonly number[]): string => (layers.length > 0 ? layers.join(',') : '-1');

/** Adds the service options to an operation's parameters. */
export const withServiceOptions = (params: URLSearchParams, { layerDefs, time, token, params: extra }: ServiceOptions): URLSearchParams => {
  if (layerDefs && Object.keys(layerDefs).length > 0) params.set('layerDefs', JSON.stringify(layerDefs));
  if (time !== undefined) params.set('time', timeParam(time));
  if (token) params.set('token', token);
  for (const [name, value] of Object.entries(extra ?? {})) params.set(name, String(value));
  return params;
};

/** The service URL without trailing slashes. */
export const serviceUrl = (url: string): string => url.replace(/\/+$/, '');
