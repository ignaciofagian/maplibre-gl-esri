import { describe, expect, it } from 'vitest';
import type { Part } from '../../src/core/part';
import { groupParts } from '../../src/layers/classified';
import { fillPart, linePart } from '../../src/symbols/parts';

const BLACK = [0, 0, 0, 1] as const;

describe('groupParts', () => {
  it('matches the n-th part of a kind across classes; missing parts stay empty', () => {
    const a: Part[] = [fillPart([1, 0, 0, 1]), linePart({ color: BLACK, width: 1 }, 'outline')];
    const b: Part[] = [fillPart([0, 1, 0, 1])];
    const groups = groupParts([a, b, []]);
    expect(groups.map((group) => [group.kind, group.parts.map((part) => Boolean(part))])).toEqual([
      ['fill', [true, true, false]],
      ['line', [true, false, false]],
    ]);
  });

  it('what MapLibre cannot vary by feature splits layers', () => {
    const dashed = linePart({ color: BLACK, width: 1, dash: [2, 2] }, 'stroke');
    const solid = linePart({ color: BLACK, width: 1 }, 'stroke');
    expect(groupParts([[dashed], [solid]])).toHaveLength(2);
    expect(groupParts([[solid], [solid]])).toHaveLength(1);
  });

  it('areas under lines, lines under markers, whatever the symbol order', () => {
    expect(groupParts([[linePart({ color: BLACK, width: 1 }, 'stroke'), fillPart(BLACK)]]).map((group) => group.kind)).toEqual(['fill', 'line']);
  });
});
