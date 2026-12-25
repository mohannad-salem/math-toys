import type { EngineEnv, ObserverHandle } from './env';
import { browserEnv } from './env';

export interface FrameInfo {
  /** Timestamp of this frame, in ms. */
  readonly time: number;
  /** Ms since the previous frame of the running loop; 0 for the first frame or a one-off redraw. */
  readonly dt: number;
  /** True when the loop is running; false for a one-off redraw while paused. */
  readonly running: boolean;
}

export interface LifecycleOptions {
  readonly target: Element;
  /** Called once per animation frame while running, and once per `invalidate()` while paused. */
  readonly onFrame: (frame: FrameInfo) => void;
  /** Called when the browser size of the target changes. */
  readonly onResize?: () => void;
  readonly env?: EngineEnv;
}

/**
 * The lifecycle every toy engine shares (D-011, docs/architecture.md rules 1 to 4):
 * start on mount; pause when off screen or the tab is hidden and resume when
 * back; start paused with reduced motion; clean up fully on destroy.
 */
export class EngineLifecycle {
  private readonly env: EngineEnv;
  private readonly target: Element;
  private readonly onFrame: (frame: FrameInfo) => void;
  private readonly onResize?: () => void;
  private visibilityObserver: ObserverHandle | null = null;
  private resizeObserver: ObserverHandle | null = null;
  private readonly onVisibilityChange = (): void => {
    this.tabHidden = this.env.document.hidden;
    this.sync();
  };
  private frameId: number | null = null;
  private lastTime: number | null = null;
  private tabHidden = false;
  private onScreen = true;
  private userPaused = false;
  private started = false;
  private destroyed = false;

  constructor(options: LifecycleOptions) {
    this.env = options.env ?? browserEnv();
    this.target = options.target;
    this.onFrame = options.onFrame;
    this.onResize = options.onResize;
  }

  /** Starts the engine. With reduced motion it starts paused and draws one finished frame. */
  start(): void {
    if (this.started || this.destroyed) return;
    this.started = true;
    this.userPaused = this.env.prefersReducedMotion();
    this.tabHidden = this.env.document.hidden;
    this.env.document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.visibilityObserver = this.env.observeVisibility((onScreen) => {
      this.onScreen = onScreen;
      this.sync();
    });
    this.visibilityObserver.observe(this.target);
    if (this.onResize) {
      this.resizeObserver = this.env.observeResize(() => {
        this.onResize?.();
        this.invalidate();
      });
      this.resizeObserver.observe(this.target);
    }
    this.sync();
    this.invalidate();
  }

  /** The visitor pressed Play (or the code did). */
  play(): void {
    if (this.destroyed) return;
    this.userPaused = false;
    this.sync();
  }

  /** The visitor pressed Pause (or the code did). */
  pause(): void {
    if (this.destroyed) return;
    this.userPaused = true;
    this.sync();
  }

  /** True when the visitor wants it playing (ignores off-screen and hidden-tab pauses). */
  get playing(): boolean {
    return !this.userPaused;
  }

  /** True when animation frames are actually being requested right now. */
  get running(): boolean {
    return this.shouldRun();
  }

  /** Asks for one redraw on the next frame. While running, the loop already does it. */
  invalidate(): void {
    if (this.destroyed || !this.started || this.frameId !== null) return;
    this.frameId = this.env.requestFrame((time) => this.tick(time));
  }

  /** Cancels the frame and removes every listener and observer. Safe to call twice. */
  destroy(): void {
    if (this.destroyed) return;
    this.destroyed = true;
    this.cancel();
    this.env.document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.visibilityObserver?.disconnect();
    this.resizeObserver?.disconnect();
    this.visibilityObserver = null;
    this.resizeObserver = null;
  }

  private shouldRun(): boolean {
    return this.started && !this.destroyed && !this.userPaused && !this.tabHidden && this.onScreen;
  }

  private cancel(): void {
    if (this.frameId !== null) {
      this.env.cancelFrame(this.frameId);
      this.frameId = null;
    }
  }

  private sync(): void {
    if (this.destroyed || !this.started) return;
    if (this.shouldRun()) {
      if (this.frameId === null) {
        this.lastTime = null;
        this.frameId = this.env.requestFrame((time) => this.tick(time));
      }
    } else {
      // Pausing shows the whole traced curve, so draw once more, as a paused frame.
      this.cancel();
      this.lastTime = null;
      if (!this.tabHidden && this.onScreen) this.invalidate();
    }
  }

  private tick(time: number): void {
    this.frameId = null;
    if (this.destroyed) return;
    const running = this.shouldRun();
    const dt = running && this.lastTime !== null ? time - this.lastTime : 0;
    this.lastTime = running ? time : null;
    this.onFrame({ time, dt, running });
    if (running && !this.destroyed && this.frameId === null) {
      this.frameId = this.env.requestFrame((t) => this.tick(t));
    }
  }
}
