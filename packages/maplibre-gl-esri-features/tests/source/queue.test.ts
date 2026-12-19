import { describe, expect, it, vi } from 'vitest';
import { TaskQueue } from '../../src/source/queue';
import { flush } from '../helpers';

/** A task that resolves when told to, and records its signal. */
const deferred = () => {
  const signals: AbortSignal[] = [];
  const resolvers: (() => void)[] = [];
  const task = (signal: AbortSignal) =>
    new Promise<void>((resolve, reject) => {
      signals.push(signal);
      resolvers.push(resolve);
      signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
    });
  return { task, signals, resolvers };
};

describe('TaskQueue', () => {
  it('runs at most `concurrency` tasks, in order', async () => {
    const settled = vi.fn();
    const queue = new TaskQueue(2, settled);
    const { task, resolvers } = deferred();
    ['a', 'b', 'c'].forEach((key) => queue.add(key, task));
    expect(resolvers).toHaveLength(2);
    expect(queue.keys()).toEqual(['a', 'b', 'c']);
    resolvers[0]!();
    await flush();
    expect(resolvers).toHaveLength(3);
    expect(settled).toHaveBeenCalledTimes(1);
    expect(queue.size).toBe(2);
  });

  it('aborts running tasks and drops waiting ones', async () => {
    const queue = new TaskQueue(1, () => undefined);
    const { task, signals, resolvers } = deferred();
    queue.add('a', task);
    queue.add('b', task);
    queue.cancel('b');
    queue.cancel('a');
    expect(signals[0]!.aborted).toBe(true);
    expect(queue.size).toBe(0);
    await flush();
    expect(resolvers).toHaveLength(1);
  });

  it('keeps a cancelled task’s slot until it settles', async () => {
    const queue = new TaskQueue(1, () => undefined);
    let finish = () => {};
    queue.add('slow', () => new Promise<void>((resolve) => (finish = resolve)));
    queue.cancel('slow');
    const next = vi.fn(async () => {});
    queue.add('next', next);
    expect(next).not.toHaveBeenCalled();
    finish();
    await flush();
    expect(next).toHaveBeenCalled();
  });

  it('adds a key once', () => {
    const queue = new TaskQueue(4, () => undefined);
    const { task, resolvers } = deferred();
    queue.add('a', task);
    queue.add('a', task);
    expect(resolvers).toHaveLength(1);
  });
});
