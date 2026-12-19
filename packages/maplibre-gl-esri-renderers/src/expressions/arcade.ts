import { expression, get, toNumber, toText, type Expression } from '../core/expression';
import { Reader, SyntaxError, tokenize, type Token } from './tokenizer';

/** What the expression is for: text concatenates with +, value adds. */
export type ArcadeMode = 'text' | 'value';

type Value = Expression | string | number;
type Term = Value | { items: Term[] };

const value = (term: Term): Value => {
  if (typeof term === 'object' && 'items' in term) throw new SyntaxError('Arrays are only supported in Concatenate');
  return term;
};

const asText = (term: Term): Value => {
  const v = value(term);
  return Array.isArray(v) ? toText(v) : typeof v === 'number' ? String(v) : v;
};

const asNumber = (term: Term): Value => {
  const v = value(term);
  return Array.isArray(v) ? toNumber(v) : v;
};

const FUNCTIONS: Record<string, (args: Term[]) => Value> = {
  UPPER: ([value = '']) => expression('upcase', asText(value)),
  LOWER: ([value = '']) => expression('downcase', asText(value)),
  TEXT: ([value = '']) => asText(value),
  NUMBER: ([argument = 0]) => expression('to-number', value(argument)),
  ROUND: ([argument = 0, places = 0]) => {
    const factor = 10 ** Number(value(places));
    return expression('/', expression('round', expression('*', asNumber(argument), factor)), factor);
  },
  DEFAULTVALUE: ([argument = '', fallback = '']) => expression('coalesce', value(argument), value(fallback)),
  CONCATENATE: (args) => {
    const [values = '', separator = ''] = args;
    const items = typeof values === 'object' && 'items' in values ? values.items : [values];
    return expression('concat', ...items.flatMap((item, i) => (i === 0 ? [asText(item)] : [asText(separator), asText(item)])));
  },
};

const featureField = (reader: Reader): Expression => {
  if (reader.accept('.')) {
    const name = reader.next();
    if (name.type !== 'name') throw new SyntaxError('Expected a field name');
    return get(name.value);
  }
  reader.expect('[');
  const name = reader.next();
  if (name.type !== 'string') throw new SyntaxError('Expected a field name');
  reader.expect(']');
  return get(name.value);
};

const term = (reader: Reader, mode: ArcadeMode): Term => {
  const token: Token = reader.next();
  if (token.type === 'string' || token.type === 'number') return token.value;
  if (token.type === 'symbol' && token.value === '(') {
    const inner = sum(reader, mode);
    reader.expect(')');
    return inner;
  }
  if (token.type === 'symbol' && token.value === '[') {
    const items: Term[] = [];
    if (!reader.accept(']')) {
      do items.push(sum(reader, mode));
      while (reader.accept(','));
      reader.expect(']');
    }
    return { items };
  }
  if (token.type !== 'name') throw new SyntaxError(`Unexpected ${String(token.value)}`);
  if (token.value === '$feature') return featureField(reader);
  if (token.value === 'TextFormatting' && reader.accept('.')) {
    const constant = reader.next();
    if (constant.type === 'name' && constant.value === 'NewLine') return '\n';
    throw new SyntaxError(`TextFormatting.${String(constant.value)} is not supported`);
  }
  const fn = FUNCTIONS[token.value.toUpperCase()];
  if (!fn || !reader.accept('(')) throw new SyntaxError(`${token.value} is not supported`);
  const args: Term[] = [];
  if (!reader.accept(')')) {
    do args.push(sum(reader, mode));
    while (reader.accept(','));
    reader.expect(')');
  }
  return fn(args);
};

const product = (reader: Reader, mode: ArcadeMode): Term => {
  let result = term(reader, mode);
  for (;;) {
    const operator = reader.accept('*') ? '*' : reader.accept('/') ? '/' : null;
    if (!operator) return result;
    result = expression(operator, asNumber(result), asNumber(term(reader, mode)));
  }
};

const sum = (reader: Reader, mode: ArcadeMode): Term => {
  const terms = [product(reader, mode)];
  while (reader.accept('+') || reader.accept('&')) terms.push(product(reader, mode));
  if (terms.length === 1) return terms[0]!;
  const textual = mode === 'text' || terms.some((item) => typeof item === 'string');
  return textual ? expression('concat', ...terms.map(asText)) : expression('+', ...terms.map(asNumber));
};

/**
 * A MapLibre expression from a one-line Arcade expression: `$feature` fields,
 * literals, `+` / `&`, TextFormatting.NewLine and a few functions (Upper,
 * Lower, Text, Number, Round, DefaultValue, Concatenate). Throws on anything else.
 */
const parse = (source: string, mode: ArcadeMode): Term => {
  const body = source.trim().replace(/^return\s+/i, '').replace(/;\s*$/, '');
  const reader = new Reader(tokenize(body, `'"`));
  const result = sum(reader, mode);
  if (!reader.done) throw new SyntaxError(`Unexpected ${String(reader.peek()?.value)}`);
  return result;
};

/** The text of an Arcade expression, for labels and unique values. */
export const arcadeToText = (source: string): Expression | string => {
  const text = asText(parse(source, 'text'));
  return typeof text === 'number' ? String(text) : text;
};

/** The value of an Arcade expression, for class breaks and visual variables. */
export const arcadeToValue = (source: string): Expression | string | number => value(parse(source, 'value'));
