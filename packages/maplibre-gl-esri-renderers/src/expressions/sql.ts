import type { FilterSpecification } from '@maplibre/maplibre-gl-style-spec';
import { expression, get, toNumber, toText, type Expression } from '../core/expression';
import { Reader, SyntaxError, tokenize } from './tokenizer';

type Operand = { kind: 'field'; value: Expression } | { kind: 'value'; value: string | number | null };

const COMPARISONS: Record<string, string> = { '=': '==', '==': '==', '<>': '!=', '!=': '!=', '<': '<', '<=': '<=', '>': '>', '>=': '>=' };

const FUNCTIONS: Record<string, (argument: Expression) => Expression> = {
  UPPER: (argument) => expression('upcase', toText(argument)),
  LOWER: (argument) => expression('downcase', toText(argument)),
};

const operand = (reader: Reader): Operand => {
  const token = reader.next();
  if (token.type === 'string') return { kind: 'value', value: token.value };
  if (token.type === 'number') return { kind: 'value', value: token.value };
  if (token.type === 'symbol' && token.value === '-') {
    const number = reader.next();
    if (number.type !== 'number') throw new SyntaxError('Expected a number');
    return { kind: 'value', value: -number.value };
  }
  if (token.type === 'quoted') return { kind: 'field', value: get(token.value) };
  if (token.type === 'name') {
    if (token.value.toUpperCase() === 'NULL') return { kind: 'value', value: null };
    const fn = FUNCTIONS[token.value.toUpperCase()];
    if (fn && reader.accept('(')) {
      const argument = operand(reader);
      reader.expect(')');
      return { kind: 'field', value: fn(argument.kind === 'field' ? argument.value : expression('literal', argument.value)) };
    }
    return { kind: 'field', value: get(token.value) };
  }
  throw new SyntaxError(`Unexpected ${token.value}`);
};

/** Both sides as MapLibre compares them: numbers as numbers, the rest as text. */
const sides = (left: Operand, right: Operand): [unknown, unknown] => {
  const numeric = typeof (left.kind === 'value' ? left.value : right.kind === 'value' ? right.value : null) === 'number';
  const side = (o: Operand) => (o.kind === 'value' ? o.value : numeric ? toNumber(o.value) : toText(o.value));
  return [side(left), side(right)];
};

/** Comparisons of two constants (as in `1=1`) are decided here: MapLibre reads them as legacy filters. */
const constantComparison = (comparison: string, a: unknown, b: unknown): Expression => {
  const [x, y] = [a as number, b as number];
  const results: Record<string, boolean> = { '==': x === y, '!=': x !== y, '<': x < y, '<=': x <= y, '>': x > y, '>=': x >= y };
  return expression('literal', results[comparison]);
};

const like = (subject: Expression, pattern: string): Expression => {
  if (/[_[]/.test(pattern.replace(/^%|%$/g, ''))) throw new SyntaxError(`LIKE pattern ${pattern} is not supported`);
  const text = toText(subject);
  const core = pattern.replace(/^%|%$/g, '');
  if (core.includes('%')) throw new SyntaxError(`LIKE pattern ${pattern} is not supported`);
  const starts = pattern.startsWith('%');
  const ends = pattern.endsWith('%') && pattern.length > 1;
  if (starts && ends) return expression('in', core, text);
  if (ends) return expression('==', expression('slice', text, 0, core.length), core);
  if (starts) return expression('==', expression('slice', text, expression('max', 0, expression('-', expression('length', text), core.length))), core);
  return expression('==', text, core);
};

const predicate = (reader: Reader): Expression => {
  if (reader.accept('(')) {
    const inner = or(reader);
    reader.expect(')');
    return inner;
  }
  const left = operand(reader);
  if (reader.accept('IS')) {
    const negate = reader.accept('NOT');
    reader.expect('NULL');
    const subject = left.kind === 'field' ? left.value : left.value;
    return expression(negate ? '!=' : '==', subject, null);
  }
  const negate = reader.accept('NOT');
  const subject = left.kind === 'field' ? left.value : expression('literal', left.value);
  let result: Expression;
  if (reader.accept('IN')) {
    reader.expect('(');
    const values: Array<string | number | null> = [];
    do {
      const value = operand(reader);
      if (value.kind !== 'value') throw new SyntaxError('IN lists take values');
      values.push(value.value);
    } while (reader.accept(','));
    reader.expect(')');
    const numeric = values.every((value) => typeof value === 'number');
    result = expression('match', numeric ? toNumber(subject) : toText(subject), values.map((value) => (numeric ? value : String(value))), true, false);
  } else if (reader.accept('LIKE')) {
    const pattern = reader.next();
    if (pattern.type !== 'string') throw new SyntaxError('LIKE takes a string');
    result = like(subject, pattern.value);
  } else if (reader.accept('BETWEEN')) {
    const low = operand(reader);
    reader.expect('AND');
    const high = operand(reader);
    const [value, min] = sides(left, low);
    const [, max] = sides(left, high);
    result = expression('all', expression('>=', value, min), expression('<=', value, max));
  } else {
    const token = reader.next();
    const comparison = token.type === 'symbol' ? COMPARISONS[token.value] : undefined;
    if (!comparison) throw new SyntaxError(`Unexpected ${String(token.value)}`);
    const right = operand(reader);
    if ((left.kind === 'value' && left.value === null) || (right.kind === 'value' && right.value === null)) throw new SyntaxError('Compare with NULL using IS NULL');
    result = left.kind === 'value' && right.kind === 'value' ? constantComparison(comparison, left.value, right.value) : expression(comparison, ...sides(left, right));
  }
  return negate ? expression('!', result) : result;
};

const not = (reader: Reader): Expression => (reader.accept('NOT') ? expression('!', not(reader)) : predicate(reader));

const and = (reader: Reader): Expression => {
  const terms = [not(reader)];
  while (reader.accept('AND')) terms.push(not(reader));
  return terms.length === 1 ? terms[0]! : expression('all', ...terms);
};

const or = (reader: Reader): Expression => {
  const terms = [and(reader)];
  while (reader.accept('OR')) terms.push(and(reader));
  return terms.length === 1 ? terms[0]! : expression('any', ...terms);
};

/**
 * A MapLibre filter from an ArcGIS SQL where clause (comparisons, AND / OR /
 * NOT, IN, BETWEEN, IS NULL, LIKE with leading or trailing %, UPPER, LOWER).
 * Throws on anything else.
 */
export const sqlToFilter = (where: string): FilterSpecification => {
  const reader = new Reader(tokenize(where, "'"));
  const filter = or(reader);
  if (!reader.done) throw new SyntaxError(`Unexpected ${String(reader.peek()?.value)}`);
  return filter as FilterSpecification;
};
