import { expression, get, toText, type Expression } from '../core/expression';
import { SyntaxError } from './tokenizer';

/**
 * The text of a legacy label expression: `[FIELD]`, "literals", NEWLINE and
 * CONCAT / & / + between them, as in `[NOMLOC] CONCAT NEWLINE CONCAT [POB] CONCAT " hab."`.
 */
export const labelExpressionToText = (source: string): Expression | string => {
  const pieces: Array<Expression | string> = [];
  const pattern = /\s*(?:\[([^\]]+)\]|"((?:[^"]|"")*)"|(NEWLINE)|(CONCAT|&|\+))\s*/giy;
  let match: RegExpExecArray | null;
  let lastIndex = 0;
  while ((match = pattern.exec(source))) {
    const [, field, literal, newline] = match;
    if (field !== undefined) pieces.push(toText(get(field)));
    else if (literal !== undefined) pieces.push(literal.replace(/""/g, '"'));
    else if (newline) pieces.push('\n');
    lastIndex = pattern.lastIndex;
  }
  if (lastIndex !== source.length || pieces.length === 0) throw new SyntaxError(`Label expression ${source} is not supported`);
  return pieces.length === 1 ? pieces[0]! : expression('concat', ...pieces);
};
