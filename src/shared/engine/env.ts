/**
 * Everything the engines need from the browser, behind one small interface so
 * unit tests can supply fakes (fake animation frames, fake observers).
 */
export interface VisibilitySource {
  readonly hidden: boolean;
  addEventListener(type: 'visibilitychange', listener: () => void): void;
  removeEventListener(type: 'visibilitychange', listener: () => void): void;
}

export interface ObserverHandle {
  observe(target: Element): void;
  disconnect(): void;
}

export interface EngineEnv {
  requestFrame(callback: (time: number) => void): number;
  cancelFrame(id: number): void;
  now(): number;
  setTimeout(callback: () => void, ms: number): number;
  clearTimeout(id: number): void;
  document: VisibilitySource;
  prefersReducedMotion(): boolean;
  devicePixelRatio(): number;
  /** Calls back with whether the target is on screen. */
  observeVisibility(callback: (onScreen: boolean) => void): ObserverHandle;
  /** Calls back when the target's size changes. */
  observeResize(callback: () => void): ObserverHandle;
}

/** The pixel ratio is capped at 2 for every canvas (docs/architecture.md). */
export const MAX_PIXEL_RATIO = 2;

export function cappedPixelRatio(ratio: number): number {
  if (!Number.isFinite(ratio) || ratio < 1) return 1;
  return Math.min(ratio, MAX_PIXEL_RATIO);
}

export function browserEnv(): EngineEnv {
  return {
    requestFrame: (cb) => window.requestAnimationFrame(cb),
    cancelFrame: (id) => window.cancelAnimationFrame(id),
    now: () => performance.now(),
    setTimeout: (cb, ms) => window.setTimeout(cb, ms),
    clearTimeout: (id) => window.clearTimeout(id),
    document,
    prefersReducedMotion: () =>
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    devicePixelRatio: () => window.devicePixelRatio || 1,
    observeVisibility: (callback) => {
      if (typeof IntersectionObserver === 'undefined') {
        return { observe: () => callback(true), disconnect: () => {} };
      }
      const observer = new IntersectionObserver((entries) => {
        const last = entries[entries.length - 1];
        if (last) callback(last.isIntersecting);
      });
      return { observe: (t) => observer.observe(t), disconnect: () => observer.disconnect() };
    },
    observeResize: (callback) => {
      if (typeof ResizeObserver === 'undefined') {
        return { observe: () => {}, disconnect: () => {} };
      }
      const observer = new ResizeObserver(() => callback());
      return { observe: (t) => observer.observe(t), disconnect: () => observer.disconnect() };
    },
  };
}
