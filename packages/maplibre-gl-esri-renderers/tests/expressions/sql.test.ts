import { describe, expect, it } from 'vitest';
import { sqlToFilter } from '../../src/expressions/sql';
import { keeps } from '../helpers';

const where = (sql: string, properties: Record<string, string | number | null>) => keeps(sqlToFilter(sql), properties);

describe('sqlToFilter', () => {
  it('comparisons with strings, numbers and quoted names', () => {
    expect(where("ambito = 'Internacional'", { ambito: 'Internacional' })).toBe(true);
    expect(where("ambito = 'Internacional'", { ambito: 'Departamental' })).toBe(false);
    expect(where('MAP <> 700020', { MAP: 700020 })).toBe(false);
    expect(where('MAP >= 10', { MAP: '12' })).toBe(true);
    expect(where('"Descrip" = \'Río\'', { Descrip: 'Río' })).toBe(true);
    expect(where("NAME = 'O''Higgins'", { NAME: "O'Higgins" })).toBe(true);
    expect(where('1=1', {})).toBe(true);
  });

  it('AND binds tighter than OR, and parentheses group', () => {
    const sql = "MAP <> 700020 AND DEPTO01 <> 'Limite Contestado' OR X = 1";
    expect(where(sql, { MAP: 1, DEPTO01: 'a', X: 0 })).toBe(true);
    expect(where(sql, { MAP: 700020, DEPTO01: 'a', X: 1 })).toBe(true);
    expect(where(sql, { MAP: 700020, DEPTO01: 'a', X: 0 })).toBe(false);
    expect(where('NOT (A = 1 OR B = 1)', { A: 0, B: 0 })).toBe(true);
  });

  it('IN, BETWEEN, IS NULL and LIKE', () => {
    expect(where('CAT IN (1, 2, 3)', { CAT: 2 })).toBe(true);
    expect(where("TIPO NOT IN ('a', 'b')", { TIPO: 'a' })).toBe(false);
    expect(where('POB BETWEEN 10 AND 20', { POB: 15 })).toBe(true);
    expect(where('POB BETWEEN 10 AND 20', { POB: 25 })).toBe(false);
    expect(where('NOMBRE IS NULL', { NOMBRE: null })).toBe(true);
    expect(where('NOMBRE IS NOT NULL', { NOMBRE: 'x' })).toBe(true);
    expect(where("NOMBRE LIKE 'Ruta%'", { NOMBRE: 'Ruta 5' })).toBe(true);
    expect(where("NOMBRE LIKE '%5'", { NOMBRE: 'Ruta 5' })).toBe(true);
    expect(where("NOMBRE LIKE '%ta%'", { NOMBRE: 'Ruta 5' })).toBe(true);
    expect(where("UPPER(NOMBRE) = 'RUTA'", { NOMBRE: 'Ruta' })).toBe(true);
  });

  it('throws on what it cannot translate', () => {
    expect(() => sqlToFilter("NOMBRE LIKE 'R_ta'")).toThrow();
    expect(() => sqlToFilter('A = ')).toThrow();
    expect(() => sqlToFilter('A = 1 B')).toThrow();
    expect(() => sqlToFilter('A = NULL')).toThrow();
  });
});
