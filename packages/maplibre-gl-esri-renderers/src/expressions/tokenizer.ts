export type Token =
  | { type: 'string'; value: string }
  | { type: 'number'; value: number }
  | { type: 'name'; value: string }
  | { type: 'quoted'; value: string }
  | { type: 'symbol'; value: string };

export class SyntaxError extends Error {}

const SYMBOLS = ['<>', '!=', '<=', '>=', '==', '&&', '||', '=', '<', '>', '(', ')', ',', '+', '-', '*', '/', '&', '[', ']', '.', ';', '!'];

/**
 * Tokens of SQL, Arcade and legacy label expressions. `stringQuotes` are the
 * characters that open strings; other quote characters open quoted names.
 */
export const tokenize = (source: string, stringQuotes: string): Token[] => {
  const tokens: Token[] = [];
  let i = 0;
  while (i < source.length) {
    const char = source[i]!;
    if (/\s/.test(char)) {
      i++;
      continue;
    }
    if (char === '"' || char === "'" || char === '`') {
      let value = '';
      i++;
      while (i < source.length) {
        if (source[i] === char && source[i + 1] === char) {
          value += char;
          i += 2;
        } else if (source[i] === char) break;
        else if (source[i] === '\\' && stringQuotes !== "'") {
          value += source[i + 1] ?? '';
          i += 2;
        } else value += source[i++];
      }
      if (source[i] !== char) throw new SyntaxError(`Unclosed ${char}`);
      i++;
      tokens.push(stringQuotes.includes(char) ? { type: 'string', value } : { type: 'quoted', value });
      continue;
    }
    const number = /^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i.exec(source.slice(i));
    if (number) {
      tokens.push({ type: 'number', value: Number(number[0]) });
      i += number[0].length;
      continue;
    }
    const name = /^[$\p{L}_][\p{L}\p{N}_$]*/u.exec(source.slice(i));
    if (name) {
      tokens.push({ type: 'name', value: name[0] });
      i += name[0].length;
      continue;
    }
    const symbol = SYMBOLS.find((candidate) => source.startsWith(candidate, i));
    if (!symbol) throw new SyntaxError(`Unexpected ${char}`);
    tokens.push({ type: 'symbol', value: symbol });
    i += symbol.length;
  }
  return tokens;
};

/** Reads tokens one by one. */
export class Reader {
  readonly #tokens: Token[];
  #index = 0;

  constructor(tokens: Token[]) {
    this.#tokens = tokens;
  }

  peek(offset = 0): Token | undefined {
    return this.#tokens[this.#index + offset];
  }

  next(): Token {
    const token = this.#tokens[this.#index++];
    if (!token) throw new SyntaxError('Unexpected end');
    return token;
  }

  /** Consumes a symbol or a (case-insensitive) keyword if it comes next. */
  accept(value: string): boolean {
    const token = this.peek();
    const matches = token && (token.type === 'symbol' ? token.value === value : token.type === 'name' && token.value.toUpperCase() === value.toUpperCase());
    if (matches) this.#index++;
    return Boolean(matches);
  }

  expect(value: string): void {
    if (!this.accept(value)) throw new SyntaxError(`Expected ${value}`);
  }

  get done(): boolean {
    return this.#index >= this.#tokens.length;
  }
}
