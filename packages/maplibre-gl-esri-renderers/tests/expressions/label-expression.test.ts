import { describe, expect, it } from 'vitest';
import { labelExpressionToText } from '../../src/expressions/label-expression';
import { evaluate } from '../helpers';

describe('legacy label expressions', () => {
  it('a field', () => {
    expect(evaluate(labelExpressionToText('[NOMBRE]'), { NOMBRE: 'Salto' })).toBe('Salto');
  });

  it('CONCAT, NEWLINE and literals', () => {
    const text = labelExpressionToText('[NOMLOC] CONCAT  NEWLINE  CONCAT [POB_TOT_22] CONCAT " hab."');
    expect(evaluate(text, { NOMLOC: 'Young', POB_TOT_22: 17000 })).toBe('Young\n17000 hab.');
    expect(evaluate(labelExpressionToText('[A] & "-" & [B]'), { A: 'x', B: 'y' })).toBe('x-y');
  });

  it('throws on functions', () => {
    expect(() => labelExpressionToText('UCASE([A])')).toThrow();
  });
});
