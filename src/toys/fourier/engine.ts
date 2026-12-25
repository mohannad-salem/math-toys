import { EngineLifecycle, Throttle, browserEnv, cappedPixelRatio } from '../../shared/engine';
import type { EngineEnv, FrameInfo } from '../../shared/engine';
import { SAMPLE_COUNT, dft, evaluateEpicycles, evaluateTip, measureGap, prepareShape } from './math';
import type { Epicycle, Point } from './math';

export type Theme = 'light' | 'dark';

/** One loop of the drawing takes 9 seconds (docs/features/page-frame-fourier.md, 12). */
export const LOOP_MS = 9000;
/** Points along the traced curve (and how finely it is sampled). */
export const TRACE_STEPS = 512;
/** Stats go to the UI at most this often (D-011): 4 times a second. */
export const STATS_INTERVAL_MS = 250;
export const DEFAULT_CIRCLES = 4;

export interface FourierStats {
  /** Time to draw one frame, in ms (smoothed). */
  readonly frameMs: number;
  /** Frames per second while running; 0 while paused. */
  readonly fps: number;
  /** Average distance between the traced curve and the target, as a share of the shape's size. */
  readonly gap: number;
  /** How long the DFT took for the current shape, in ms. */
  readonly dftMs: number;
  /** Circles drawn. */
  readonly k: number;
  /** Pixel ratio in use (capped at 2). */
  readonly pixelRatio: number;
}

export interface FourierEngineOptions {
  readonly theme?: Theme;
  readonly circles?: number;
  readonly onStats?: (stats: FourierStats) => void;
  readonly env?: EngineEnv;
}

/** Canvas colours from docs/design.md, plus the Fourier toy colour. */
export const CANVAS_COLORS = {
  light: {
    target: 'rgba(17,17,17,.22)',
    helper: 'rgba(17,17,17,.28)',
    ink: '#111111',
    trace: '#e4442a',
  },
  dark: {
    target: 'rgba(243,242,238,.22)',
    helper: 'rgba(243,242,238,.28)',
    ink: '#f3f2ee',
    trace: '#ff6a4d',
  },
} as const;

const TRACE_WIDTH = 3.2;
const STAGE_FILL = 0.36; // shape [-1, 1] spans 72% of the stage's shorter side
const SMOOTHING = 0.9;

export class FourierEngine {
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly env: EngineEnv;
  private readonly lifecycle: EngineLifecycle;
  private readonly statsThrottle: Throttle<FourierStats>;

  private theme: Theme;
  private target: Point[] = [];
  private circles: Epicycle[] = [];
  private k: number;
  private dftMs = 0;
  private gap = 0;
  private pixelRatio = 1;
  private width = 0;
  private height = 0;

  private phase = 0;
  private trace: Point[] = [];
  private traceIndex = 0;
  private fullTrace: Point[] | null = null;

  private frameMs = 0;
  private fps = 0;

  constructor(canvas: HTMLCanvasElement, options: FourierEngineOptions = {}) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is not available');
    this.canvas = canvas;
    this.ctx = ctx;
    this.env = options.env ?? browserEnv();
    this.theme = options.theme ?? 'light';
    this.k = Math.max(1, Math.round(options.circles ?? DEFAULT_CIRCLES));
    const onStats = options.onStats;
    this.statsThrottle = new Throttle<FourierStats>(this.env, STATS_INTERVAL_MS, (s) =>
      onStats?.(s),
    );
    this.lifecycle = new EngineLifecycle({
      target: canvas,
      env: this.env,
      onFrame: (frame) => this.frame(frame),
      onResize: () => this.resize(),
    });
  }

  /** Starts on mount. With reduced motion it starts paused and shows the whole curve. */
  start(): void {
    this.resize();
    this.lifecycle.start();
  }

  /** Sets a new shape in math coordinates (y grows upward) and rebuilds the circles. */
  setShape(points: readonly Point[]): void {
    this.target = prepareShape(points, SAMPLE_COUNT);
    const t0 = this.env.now();
    this.circles = dft(this.target);
    this.dftMs = this.env.now() - t0;
    this.k = Math.min(this.k, Math.max(1, this.circles.length));
    this.restartTrace();
    this.updateGap();
    this.lifecycle.invalidate();
  }

  /** Uses the first k circles. Clears the old trace and redraws on the next frame. */
  setCircles(k: number): void {
    const max = Math.max(1, this.circles.length || SAMPLE_COUNT);
    this.k = Math.min(max, Math.max(1, Math.round(k)));
    this.restartTrace();
    this.updateGap();
    this.lifecycle.invalidate();
  }

  setTheme(theme: Theme): void {
    if (theme === this.theme) return;
    this.theme = theme;
    this.lifecycle.invalidate();
  }

  play(): void {
    this.lifecycle.play();
  }

  pause(): void {
    this.lifecycle.pause();
  }

  get playing(): boolean {
    return this.lifecycle.playing;
  }

  /** Cancels the animation frame and removes every listener, observer and timer. */
  destroy(): void {
    this.lifecycle.destroy();
    this.statsThrottle.cancel();
  }

  /** Clears the old trace and starts a new loop from the beginning. */
  private restartTrace(): void {
    this.phase = 0;
    this.trace = [];
    this.traceIndex = 0;
    this.fullTrace = null;
  }

  private updateGap(): void {
    this.gap = this.target.length > 0 ? measureGap(this.target, this.circles, this.k) : 0;
  }

  private resize(): void {
    this.pixelRatio = cappedPixelRatio(this.env.devicePixelRatio());
    this.width = this.canvas.clientWidth;
    this.height = this.canvas.clientHeight;
    this.canvas.width = Math.round(this.width * this.pixelRatio);
    this.canvas.height = Math.round(this.height * this.pixelRatio);
  }

  private frame(frame: FrameInfo): void {
    const started = this.env.now();
    if (frame.running) {
      this.phase = (this.phase + frame.dt / LOOP_MS) % 1;
      this.extendTrace(this.phase);
    }
    this.draw(frame.running);
    const spent = this.env.now() - started;
    this.frameMs = this.frameMs === 0 ? spent : this.frameMs * SMOOTHING + spent * (1 - SMOOTHING);
    if (frame.running && frame.dt > 0) {
      const instant = 1000 / frame.dt;
      this.fps = this.fps === 0 ? instant : this.fps * SMOOTHING + instant * (1 - SMOOTHING);
    } else if (!frame.running) {
      this.fps = 0;
    }
    this.statsThrottle.push({
      frameMs: this.frameMs,
      fps: this.fps,
      gap: this.gap,
      dftMs: this.dftMs,
      k: this.k,
      pixelRatio: this.pixelRatio,
    });
  }

  /** Adds trace points up to loop phase t; a new loop starts a fresh trace. */
  private extendTrace(t: number): void {
    const wanted = Math.floor(t * TRACE_STEPS);
    if (wanted < this.traceIndex) {
      this.trace = [];
      this.traceIndex = 0;
    }
    while (this.traceIndex <= wanted) {
      this.trace.push(evaluateTip(this.circles, this.k, this.traceIndex / TRACE_STEPS));
      this.traceIndex += 1;
    }
  }

  private wholeTrace(): Point[] {
    if (!this.fullTrace) {
      const points: Point[] = [];
      for (let i = 0; i <= TRACE_STEPS; i += 1) {
        points.push(evaluateTip(this.circles, this.k, i / TRACE_STEPS));
      }
      this.fullTrace = points;
    }
    return this.fullTrace;
  }

  private draw(running: boolean): void {
    const ctx = this.ctx;
    const colors = CANVAS_COLORS[this.theme];
    const scale = Math.min(this.width, this.height) * STAGE_FILL;
    const cx = this.width / 2;
    const cy = this.height / 2;
    // Math y grows upward; the canvas y grows downward, so y is flipped.
    const px = (x: number): number => cx + x * scale;
    const py = (y: number): number => cy - y * scale;

    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    if (this.circles.length === 0) return;

    const path = (points: readonly Point[], close: boolean): void => {
      ctx.beginPath();
      points.forEach((p, i) => (i === 0 ? ctx.moveTo(px(p.x), py(p.y)) : ctx.lineTo(px(p.x), py(p.y))));
      if (close) ctx.closePath();
    };

    // Dashed target shape.
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = colors.target;
    ctx.setLineDash([2, 6]);
    path(this.target, true);
    ctx.stroke();
    ctx.setLineDash([]);

    // Circles and arms at the current moment of the loop.
    const state = evaluateEpicycles(this.circles, this.k, this.phase);
    ctx.lineWidth = 1;
    ctx.strokeStyle = colors.helper;
    ctx.beginPath();
    for (let i = 0; i < state.centers.length; i += 1) {
      const r = this.circles[i].amp * scale;
      if (r <= 0.6) continue;
      const c = state.centers[i];
      ctx.moveTo(px(c.x) + r, py(c.y));
      ctx.arc(px(c.x), py(c.y), r, 0, Math.PI * 2);
    }
    ctx.stroke();

    ctx.lineWidth = 1.25;
    ctx.strokeStyle = colors.ink;
    ctx.beginPath();
    ctx.moveTo(px(0), py(0));
    for (let i = 1; i < state.centers.length; i += 1) {
      ctx.lineTo(px(state.centers[i].x), py(state.centers[i].y));
    }
    ctx.lineTo(px(state.tip.x), py(state.tip.y));
    ctx.stroke();

    // Traced curve: the part so far while running, the whole curve while paused.
    const traced = running ? this.trace : this.wholeTrace();
    if (traced.length > 1) {
      ctx.lineWidth = TRACE_WIDTH;
      ctx.strokeStyle = colors.trace;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      path(traced, false);
      ctx.stroke();
    }

    ctx.fillStyle = colors.trace;
    ctx.beginPath();
    ctx.arc(px(state.tip.x), py(state.tip.y), 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}
