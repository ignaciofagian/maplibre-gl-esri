type Task = (signal: AbortSignal) => Promise<void>;

interface Entry {
  task: Task;
  controller: AbortController;
}

/**
 * Runs keyed tasks, at most `concurrency` at a time, in the order they came.
 * Cancelling aborts a running task's signal or drops a waiting one.
 */
export class TaskQueue {
  readonly #concurrency: number;
  readonly #waiting = new Map<string, Entry>();
  readonly #running = new Map<string, Entry>();
  readonly #onSettled: () => void;
  // Running tasks that were cancelled still hold their slot until they settle.
  #slots = 0;

  constructor(concurrency: number, onSettled: () => void) {
    this.#concurrency = Math.max(1, Math.floor(concurrency));
    this.#onSettled = onSettled;
  }

  /** Tasks waiting or running, cancelled ones left out. */
  get size(): number {
    return this.#waiting.size + this.#running.size;
  }

  has(key: string): boolean {
    return this.#waiting.has(key) || this.#running.has(key);
  }

  keys(): string[] {
    return [...this.#running.keys(), ...this.#waiting.keys()];
  }

  add(key: string, task: Task): void {
    if (this.has(key)) return;
    this.#waiting.set(key, { task, controller: new AbortController() });
    this.#pump();
  }

  cancel(key: string): void {
    this.#waiting.delete(key);
    const running = this.#running.get(key);
    if (!running) return;
    this.#running.delete(key);
    running.controller.abort();
  }

  cancelAll(): void {
    for (const key of this.keys()) this.cancel(key);
  }

  #pump(): void {
    for (const [key, entry] of this.#waiting) {
      if (this.#slots >= this.#concurrency) return;
      this.#waiting.delete(key);
      this.#running.set(key, entry);
      this.#slots++;
      void this.#run(key, entry);
    }
  }

  async #run(key: string, entry: Entry): Promise<void> {
    try {
      await entry.task(entry.controller.signal);
    } catch {
      // Tasks report their own errors.
    } finally {
      this.#slots--;
      if (this.#running.get(key) === entry) this.#running.delete(key);
      this.#pump();
      this.#onSettled();
    }
  }
}
