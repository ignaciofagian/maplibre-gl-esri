/** Epoch milliseconds or a date. */
export type TimeInstant = number | Date;

/** An instant, or an extent where `null` leaves that end open. */
export type TimeValue = TimeInstant | readonly [TimeInstant | null, TimeInstant | null];

export type ParamValue = string | number | boolean;

const epoch = (instant: TimeInstant | null): string => (instant === null ? 'null' : String(instant.valueOf()));

export const timeParam = (time: TimeValue): string => (typeof time === 'number' || time instanceof Date ? epoch(time) : time.map(epoch).join(','));

/** The layer URL without trailing slashes. */
export const layerUrl = (url: string): string => url.replace(/\/+$/, '');
