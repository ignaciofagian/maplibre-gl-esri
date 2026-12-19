import { describe, expect, it } from 'vitest';
import { arcadeToText, arcadeToValue } from '../../src/expressions/arcade';
import { evaluate } from '../helpers';

describe('Arcade', () => {
  it('fields, literals and concatenation as text', () => {
    expect(evaluate(arcadeToText('$feature.nombre'), { nombre: 'Salto' })).toBe('Salto');
    expect(evaluate(arcadeToText('$feature["nombre"] + " (" + $feature.DEPTO + ")"'), { nombre: 'Salto', DEPTO: 'SA' })).toBe('Salto (SA)');
    expect(evaluate(arcadeToText('return $feature.A + TextFormatting.NewLine + $feature.B;'), { A: 1, B: 2 })).toBe('1\n2');
    expect(evaluate(arcadeToText('Upper($feature.a) & Lower("X")'), { a: 'b' })).toBe('Bx');
    expect(evaluate(arcadeToText('Concatenate([$feature.a, $feature.b], " - ")'), { a: 'x', b: 'y' })).toBe('x - y');
    expect(evaluate(arcadeToText('DefaultValue($feature.a, "sin dato")'), { a: null })).toBe('sin dato');
  });

  it('numbers as values', () => {
    expect(evaluate(arcadeToValue('$feature.POB / $feature.AREA * 100'), { POB: 50, AREA: 200 })).toBe(25);
    expect(evaluate(arcadeToValue('$feature.A + $feature.B'), { A: 2, B: 3 })).toBe(5);
    expect(evaluate(arcadeToValue('Round($feature.A, 1)'), { A: 2.345 })).toBe(2.3);
  });

  it('throws on scripts and unknown functions', () => {
    expect(() => arcadeToText('var x = 1; return x')).toThrow();
    expect(() => arcadeToText('Geometry($feature)')).toThrow();
  });
});
