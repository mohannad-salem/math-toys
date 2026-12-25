import type { EngineEnv } from './env';

/** A fake browser for unit tests: manual animation frames, clock, timers, observers. */
export class FakeEnv implements EngineEnv {
  time = 0;
  reduced = false;
  ratio = 1;
  document = new FakeDocument();
  private nextId = 1;
  frames = new Map<number, (t: number) => void>();
  timers = new Map<number, { at: number; cb: () => void }>();
  visibilityCallbacks = new Set<(on: boolean) => void>();
  resizeCallbacks = new Set<() => void>();

  requestFrame = (cb: (t: number) => void): number => {
    const id = this.nextId++;
    this.frames.set(id, cb);
    return id;
  };
  cancelFrame = (id: number): void => {
    this.frames.delete(id);
  };
  now = (): number => this.time;
  setTimeout = (cb: () => void, ms: number): number => {
    const id = this.nextId++;
    this.timers.set(id, { at: this.time + ms, cb });
    return id;
  };
  clearTimeout = (id: number): void => {
    this.timers.delete(id);
  };
  prefersReducedMotion = (): boolean => this.reduced;
  devicePixelRatio = (): number => this.ratio;
  observeVisibility = (cb: (on: boolean) => void) => ({
    observe: () => this.visibilityCallbacks.add(cb),
    disconnect: () => this.visibilityCallbacks.delete(cb),
  });
  observeResize = (cb: () => void) => ({
    observe: () => this.resizeCallbacks.add(cb),
    disconnect: () => this.resizeCallbacks.delete(cb),
  });

  /** Runs every pending animation frame once, `ms` after the last one. */
  step(ms = 16): void {
    this.advance(ms);
    const pending = [...this.frames.entries()];
    this.frames.clear();
    for (const [, cb] of pending) cb(this.time);
  }

  /** Moves the clock and fires due timers. */
  advance(ms: number): void {
    this.time += ms;
    for (const [id, t] of [...this.timers]) {
      if (t.at <= this.time) {
        this.timers.delete(id);
        t.cb();
      }
    }
  }

  setOnScreen(on: boolean): void {
    for (const cb of [...this.visibilityCallbacks]) cb(on);
  }

  setHidden(hidden: boolean): void {
    this.document.hidden = hidden;
    this.document.fire();
  }

  /** Anything still alive: frames, timers, listeners, observers. */
  get leftRunning(): number {
    return (
      this.frames.size +
      this.timers.size +
      this.visibilityCallbacks.size +
      this.resizeCallbacks.size +
      this.document.listeners.size
    );
  }
}

class FakeDocument {
  hidden = false;
  listeners = new Set<() => void>();
  addEventListener(_type: 'visibilitychange', l: () => void): void {
    this.listeners.add(l);
  }
  removeEventListener(_type: 'visibilitychange', l: () => void): void {
    this.listeners.delete(l);
  }
  fire(): void {
    for (const l of [...this.listeners]) l();
  }
}

export interface DrawCall {
  readonly name: string;
  readonly args: unknown[];
}

/** A fake canvas whose 2D context records every call. */
export function fakeCanvas(width = 400, height = 300): {
  canvas: HTMLCanvasElement;
  calls: DrawCall[];
  /** Listeners the engine has added to the canvas right now. */
  listeners: Map<string, Set<(event: never) => void>>;
  /** Fires a pointer event at the canvas's listeners, at a position inside the canvas box. */
  fire: (type: string, x?: number, y?: number, pointerId?: number) => void;
} {
  const listeners = new Map<string, Set<(event: never) => void>>();
  const calls: DrawCall[] = [];
  const state: Record<string, unknown> = {};
  const ctx = new Proxy(state, {
    get(target, prop: string) {
      if (prop in target) return target[prop];
      return (...args: unknown[]) => {
        calls.push({ name: prop, args });
      };
    },
    set(target, prop: string, value) {
      target[prop] = value;
      calls.push({ name: `set:${prop}`, args: [value] });
      return true;
    },
  });
  const canvas = {
    clientWidth: width,
    clientHeight: height,
    width: 0,
    height: 0,
    style: {} as Record<string, string>,
    getContext: () => ctx,
    getBoundingClientRect: () => ({
      left: 0,
      top: 0,
      right: width,
      bottom: height,
      width,
      height,
    }),
    addEventListener: (type: string, l: (event: never) => void) => {
      const set = listeners.get(type) ?? new Set();
      set.add(l);
      listeners.set(type, set);
    },
    removeEventListener: (type: string, l: (event: never) => void) => {
      listeners.get(type)?.delete(l);
    },
  } as unknown as HTMLCanvasElement;
  const fire = (type: string, x = 0, y = 0, pointerId = 1): void => {
    const event = { type, clientX: x, clientY: y, pointerId, button: 0, preventDefault: () => {} };
    for (const l of [...(listeners.get(type) ?? [])]) l(event as never);
  };
  return { canvas, calls, listeners, fire };
}
