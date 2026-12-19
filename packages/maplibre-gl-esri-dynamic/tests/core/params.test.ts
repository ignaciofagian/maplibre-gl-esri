import { describe, expect, it } from 'vitest';
import { layerIds, serviceUrl, timeParam, withServiceOptions } from '../../src/core/params';

describe('timeParam', () => {
  it('an instant as epoch milliseconds, from a number or a date', () => {
    expect(timeParam(1199145600000)).toBe('1199145600000');
    expect(timeParam(new Date(Date.UTC(2008, 0, 1)))).toBe('1199145600000');
  });

  it('an extent, with null for an open end', () => {
    expect(timeParam([new Date(Date.UTC(2008, 0, 1)), 1230768000000])).toBe('1199145600000,1230768000000');
    expect(timeParam([null, 1230768000000])).toBe('null,1230768000000');
  });
});

describe('layerIds', () => {
  it('joins ids, and matches no layer when empty', () => {
    expect(layerIds([1, 2, 5])).toBe('1,2,5');
    expect(layerIds([])).toBe('-1');
  });
});

describe('withServiceOptions', () => {
  it('encodes layerDefs as JSON keyed by layer id', () => {
    const params = withServiceOptions(new URLSearchParams(), { layerDefs: { 0: "TIPO = 'A & B'", 3: 'AREA > 10' } });
    expect(JSON.parse(params.get('layerDefs')!)).toEqual({ 0: "TIPO = 'A & B'", 3: 'AREA > 10' });
    expect(params.toString()).toContain('layerDefs=%7B%220%22%3A%22TIPO+%3D+%27A+%26+B%27%22');
  });

  it('leaves out what is not set', () => {
    expect(withServiceOptions(new URLSearchParams({ f: 'json' }), { layerDefs: {} }).toString()).toBe('f=json');
  });

  it('adds time and token, and lets extra params win', () => {
    const params = withServiceOptions(new URLSearchParams({ f: 'image', dpi: '96' }), { time: 5, token: 'abc', params: { dpi: 300, gdbVersion: 'v1', historicMoment: false } });
    expect(Object.fromEntries(params)).toEqual({ f: 'image', dpi: '300', time: '5', token: 'abc', gdbVersion: 'v1', historicMoment: 'false' });
  });
});

describe('serviceUrl', () => {
  it('drops trailing slashes', () => {
    expect(serviceUrl('https://host/arcgis/rest/services/A/MapServer//')).toBe('https://host/arcgis/rest/services/A/MapServer');
  });
});
