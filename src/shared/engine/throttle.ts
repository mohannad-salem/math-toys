import type { EngineEnv } from './env';

/**
 * Limits how often `emit` runs: at most once per `intervalMs`. A call that
 * arrives too early is held and sent when the interval ends, so the last
 * value is never lost. `cancel()` clears the pending timer.
 */
export class Throttle<T> {
  private lastEmit = -Infinity;
  private timer: number | null = null;
  private pending: T | undefined;
  private hasPending = false;

  constructor(
    private readonly env: Pick<EngineEnv, 'now' | 'setTimeout' | 'clearTimeout'>,
    private readonly intervalMs: number,
    private readonly emit: (value: T) => void,
  ) {}

  push(value: T): void {
    const wait = this.lastEmit + this.intervalMs - this.env.now();
    if (wait <= 0 && this.timer === null) {
      this.send(value);
      return;
    }
    this.pending = value;
    this.hasPending = true;
    if (this.timer === null) {
      this.timer = this.env.setTimeout(() => {
        this.timer = null;
        if (this.hasPending) {
          const v = this.pending as T;
          this.hasPending = false;
          this.pending = undefined;
          this.send(v);
        }
      }, Math.max(0, wait));
    }
  }

  cancel(): void {
    if (this.timer !== null) {
      this.env.clearTimeout(this.timer);
      this.timer = null;
    }
    this.hasPending = false;
    this.pending = undefined;
  }

  private send(value: T): void {
    this.lastEmit = this.env.now();
    this.emit(value);
  }
}
