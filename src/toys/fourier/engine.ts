import { EngineLifecycle, Throttle, browserEnv, cappedPixelRatio } from '../../shared/engine';
import type { EngineEnv, FrameInfo } from '../../shared/engine';
import {
  SAMPLE_COUNT,
  dft,
  evaluateEpicycles,
  evaluateTip,
  isDrawingAccepted,
  measureGap,
  prepareShape,
} from './math';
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

/** What happened when the visitor lifted the pointer in drawing mode. */
export type DrawingResult = 'accepted' | 'too-short';

export interface DrawingHandlers {
  /** A stroke has started (the pointer went down on the stage). */
  readonly onStroke?: () => void;
  /** The stroke ended. 'accepted' means drawing mode is over and the drawing is the new shape. */
  readonly onResult: (result: DrawingResult) => void;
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
/** A pointer move is kept as a point only when it is this far (in math units) from the last one. */
const MIN_POINT_SPACING = 0.01;
/** The stage's shorter side, in math units: the unit that "10% of the stage" is measured in. */
const STAGE_SIZE = 1 / STAGE_FILL;

/** The old shape fades out while the new one fades in, over about 250 ms (D-026). */
export const FADE_MS = 250;

/** Everything needed to draw one shape: the dashed target, the circles and the traced curve. */
interface Scene {
  readonly target: readonly Point[];
  readonly circles: readonly Epicycle[];
  readonly k: number;
  readonly phase: number;
  readonly traced: readonly Point[];
}

/** What fades out when a new shape replaces the old one: a shape's picture, or a stroke. */
type Outgoing = { readonly scene: Scene } | { readonly stroke: readonly Point[] };

export interface SetShapeOptions {
  /**
   * Fade from what is on the stage now to the new shape (D-026). Without it, or with reduced
   * motion, the switch is instant.
   */
  readonly fade?: boolean;
  /** A stroke to fade out instead of the current shape: the accepted drawing's own stroke. */
  readonly fadeFrom?: readonly Point[];
}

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
  private gapStale = false;
  private pixelRatio = 1;
  private width = 0;
  private height = 0;

  private phase = 0;
  private trace: Point[] = [];
  private traceIndex = 0;
  /** True once a loop has finished: the whole curve stays on screen from then on (D-022). */
  private traceComplete = false;
  private fullTrace: Point[] | null = null;

  /** The picture fading out, while a new shape fades in. Null when no fade is running. */
  private outgoing: Outgoing | null = null;
  /** Frame time when the fade started; null until the first frame after the switch. */
  private fadeStart: number | null = null;
  /** How far the new shape has faded in, 0 to 1. */
  private fadeIn = 1;

  private frameMs = 0;
  private fps = 0;

  private drawingHandlers: DrawingHandlers | null = null;
  /** The stroke being drawn, in math coordinates (y grows upward). Null between strokes. */
  private pen: Point[] | null = null;
  /** The pointer that started the stroke; every other pointer is ignored until it ends. */
  private penPointerId: number | null = null;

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
    canvas.addEventListener('pointerdown', this.onPointerDown);
    canvas.addEventListener('pointermove', this.onPointerMove);
    canvas.addEventListener('pointerup', this.onPointerEnd);
    canvas.addEventListener('pointercancel', this.onPointerEnd);
    canvas.addEventListener('pointerleave', this.onPointerEnd);
  }

  /** Starts on mount. With reduced motion it starts paused and shows the whole curve. */
  start(): void {
    this.resize();
    this.lifecycle.start();
  }

  /** Sets a new shape in math coordinates (y grows upward) and rebuilds the circles. */
  setShape(points: readonly Point[], options: SetShapeOptions = {}): void {
    this.startFade(options);
    this.target = prepareShape(points, SAMPLE_COUNT);
    const t0 = this.env.now();
    this.circles = dft(this.target);
    this.dftMs = this.env.now() - t0;
    this.k = Math.min(this.k, Math.max(1, this.circles.length));
    this.restartTrace();
    this.updateGap();
    this.lifecycle.invalidate();
  }

  private startFade(options: SetShapeOptions): void {
    this.fadeStart = null;
    this.fadeIn = 1;
    if (!options.fade || this.env.prefersReducedMotion()) {
      this.outgoing = null;
      return;
    }
    if (options.fadeFrom) {
      this.outgoing = { stroke: options.fadeFrom };
    } else if (this.circles.length > 0) {
      this.outgoing = { scene: this.currentScene() };
    } else {
      this.outgoing = null;
    }
    if (this.outgoing) {
      this.fadeIn = 0;
      this.lifecycle.invalidate();
    }
  }

  /** The shape now on the stage: 256 resampled points, ready to write into a share link. */
  getShape(): readonly Point[] {
    return this.target;
  }

  /**
   * Uses the first k circles. The whole curve for the new k shows on the next frame and the
   * circles keep running along it (D-027). A shape that has just loaded and a guess round that
   * has just started pass restartTrace, to draw the curve again from the start.
   */
  setCircles(k: number, options: { restartTrace?: boolean } = {}): void {
    const max = Math.max(1, this.circles.length || SAMPLE_COUNT);
    const next = Math.min(max, Math.max(1, Math.round(k)));
    if (options.restartTrace) {
      this.k = next;
      this.restartTrace();
    } else if (next !== this.k) {
      this.k = next;
      // The loop position stays; only the curve is worked out again, once, on the next frame.
      this.traceComplete = true;
      this.trace = [];
      this.fullTrace = null;
    }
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

  get drawing(): boolean {
    return this.drawingHandlers !== null;
  }

  /**
   * Enters drawing mode: the stage takes the pointer (the page does not scroll under it) and shows
   * the stroke as it is drawn. Lifting the pointer, or leaving the stage, finishes the stroke.
   */
  startDrawing(handlers: DrawingHandlers): void {
    this.drawingHandlers = handlers;
    this.outgoing = null;
    this.fadeIn = 1;
    this.pen = null;
    this.canvas.style.touchAction = 'none';
    this.canvas.style.cursor = 'crosshair';
    this.lifecycle.invalidate();
  }

  /** Leaves drawing mode and keeps the previous shape. */
  cancelDrawing(): void {
    if (!this.drawingHandlers) return;
    this.endDrawing();
    this.lifecycle.invalidate();
  }

  /** Cancels the animation frame and removes every listener, observer and timer. */
  destroy(): void {
    this.canvas.removeEventListener('pointerdown', this.onPointerDown);
    this.canvas.removeEventListener('pointermove', this.onPointerMove);
    this.canvas.removeEventListener('pointerup', this.onPointerEnd);
    this.canvas.removeEventListener('pointercancel', this.onPointerEnd);
    this.canvas.removeEventListener('pointerleave', this.onPointerEnd);
    this.endDrawing();
    this.lifecycle.destroy();
    this.statsThrottle.cancel();
  }

  private endDrawing(): void {
    this.drawingHandlers = null;
    this.pen = null;
    this.penPointerId = null;
    this.canvas.style.touchAction = '';
    this.canvas.style.cursor = '';
  }

  /** Converts a pointer position back to math coordinates, as draw() converts them forward. */
  private toMath(event: PointerEvent): Point {
    const rect = this.canvas.getBoundingClientRect();
    const scale = Math.min(this.width, this.height) * STAGE_FILL;
    return {
      x: (event.clientX - rect.left - this.width / 2) / scale,
      y: (this.height / 2 - (event.clientY - rect.top)) / scale,
    };
  }

  private readonly onPointerDown = (event: PointerEvent): void => {
    if (!this.drawingHandlers || event.button > 0 || this.penPointerId !== null) return;
    event.preventDefault();
    this.penPointerId = event.pointerId;
    this.pen = [this.toMath(event)];
    this.drawingHandlers.onStroke?.();
    this.lifecycle.invalidate();
  };

  private readonly onPointerMove = (event: PointerEvent): void => {
    if (!this.pen || event.pointerId !== this.penPointerId) return;
    const rect = this.canvas.getBoundingClientRect();
    const inside =
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom;
    // A finger keeps its pointer captured outside the stage, so leaving is checked here too.
    if (!inside) {
      this.onPointerEnd();
      return;
    }
    const point = this.toMath(event);
    const last = this.pen[this.pen.length - 1];
    if (Math.hypot(point.x - last.x, point.y - last.y) > MIN_POINT_SPACING) {
      this.pen.push(point);
      this.lifecycle.invalidate();
    }
  };

  /** Lifting the pointer, a cancelled touch and leaving the stage all finish the stroke. */
  private readonly onPointerEnd = (event?: PointerEvent): void => {
    const handlers = this.drawingHandlers;
    const pen = this.pen;
    if (!handlers || !pen) return;
    if (event && event.pointerId !== this.penPointerId) return;
    this.pen = null;
    this.penPointerId = null;
    if (!isDrawingAccepted(pen, STAGE_SIZE)) {
      handlers.onResult('too-short');
      this.lifecycle.invalidate();
      return;
    }
    this.endDrawing();
    this.setShape(pen, { fade: true, fadeFrom: pen });
    this.lifecycle.play();
    handlers.onResult('accepted');
  };

  /** Clears the old trace and starts a new loop from the beginning. */
  private restartTrace(): void {
    this.phase = 0;
    this.trace = [];
    this.traceIndex = 0;
    this.traceComplete = false;
    this.fullTrace = null;
  }

  /** The gap is worked out on the next frame, so a fast drag pays for it once per frame. */
  private updateGap(): void {
    this.gapStale = true;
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
    this.advanceFade(frame.time);
    if (this.gapStale) {
      this.gapStale = false;
      this.gap = this.target.length > 0 ? measureGap(this.target, this.circles, this.k) : 0;
    }
    if (frame.running) {
      const advanced = this.phase + frame.dt / LOOP_MS;
      this.phase = advanced % 1;
      // Only a real wrap past the end of the loop finishes the curve; frames that land in
      // the same trace step (60 Hz and faster) or a resume with dt 0 must not.
      if (advanced >= 1) {
        this.traceComplete = true;
        this.trace = [];
      } else {
        this.extendTrace(this.phase);
      }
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

  /** Adds trace points up to loop phase t while the first loop is still being traced. */
  private extendTrace(t: number): void {
    if (this.traceComplete) return;
    const wanted = Math.floor(t * TRACE_STEPS);
    while (this.traceIndex <= wanted) {
      this.trace.push(evaluateTip(this.circles, this.k, this.traceIndex / TRACE_STEPS));
      this.traceIndex += 1;
    }
  }

  /** Moves the fade on by the frame's time; asks for another frame until it is over. */
  private advanceFade(time: number): void {
    if (!this.outgoing) return;
    if (this.fadeStart === null) this.fadeStart = time;
    const progress = Math.min(1, Math.max(0, (time - this.fadeStart) / FADE_MS));
    if (progress >= 1) {
      this.outgoing = null;
      this.fadeStart = null;
      this.fadeIn = 1;
      return;
    }
    this.fadeIn = progress;
    this.lifecycle.invalidate();
  }

  /** The curve the stage shows: the part so far in the first loop, the whole curve after it. */
  private tracedNow(running: boolean): readonly Point[] {
    return running && !this.traceComplete ? this.trace : this.wholeTrace();
  }

  private currentScene(): Scene {
    return {
      target: this.target,
      circles: this.circles,
      k: this.k,
      phase: this.phase,
      // A copy, so the fading picture does not change when the new shape starts tracing.
      traced: this.tracedNow(this.lifecycle.running).slice(),
    };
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
    ctx.setTransform(this.pixelRatio, 0, 0, this.pixelRatio, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, this.width, this.height);

    // In drawing mode only the visitor's stroke is shown; the old shape returns afterwards.
    if (this.drawingHandlers) {
      if (this.pen) this.drawStroke(this.pen, colors);
      return;
    }

    if (this.circles.length === 0) return;
    const incoming: Scene = {
      target: this.target,
      circles: this.circles,
      k: this.k,
      phase: this.phase,
      traced: this.tracedNow(running),
    };
    if (this.outgoing) {
      ctx.globalAlpha = 1 - this.fadeIn;
      if ('stroke' in this.outgoing) this.drawStroke(this.outgoing.stroke, colors);
      else this.drawScene(this.outgoing.scene, colors);
      ctx.globalAlpha = this.fadeIn;
    }
    this.drawScene(incoming, colors);
    ctx.globalAlpha = 1;
  }

  private drawStroke(points: readonly Point[], colors: (typeof CANVAS_COLORS)[Theme]): void {
    if (points.length < 2) return;
    const ctx = this.ctx;
    const scale = Math.min(this.width, this.height) * STAGE_FILL;
    ctx.lineWidth = TRACE_WIDTH;
    ctx.strokeStyle = colors.trace;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    points.forEach((p, i) => {
      const x = this.width / 2 + p.x * scale;
      const y = this.height / 2 - p.y * scale;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();
  }

  private drawScene(scene: Scene, colors: (typeof CANVAS_COLORS)[Theme]): void {
    const ctx = this.ctx;
    const scale = Math.min(this.width, this.height) * STAGE_FILL;
    const cx = this.width / 2;
    const cy = this.height / 2;
    // Math y grows upward; the canvas y grows downward, so y is flipped.
    const px = (x: number): number => cx + x * scale;
    const py = (y: number): number => cy - y * scale;

    const path = (points: readonly Point[], close: boolean): void => {
      ctx.beginPath();
      points.forEach((p, i) => (i === 0 ? ctx.moveTo(px(p.x), py(p.y)) : ctx.lineTo(px(p.x), py(p.y))));
      if (close) ctx.closePath();
    };

    // Dashed target shape.
    ctx.lineWidth = 1.25;
    ctx.strokeStyle = colors.target;
    ctx.setLineDash([2, 6]);
    path(scene.target, true);
    ctx.stroke();
    ctx.setLineDash([]);

    // Circles and arms at the current moment of the loop.
    const state = evaluateEpicycles(scene.circles, scene.k, scene.phase);
    ctx.lineWidth = 1;
    ctx.strokeStyle = colors.helper;
    ctx.beginPath();
    for (let i = 0; i < state.centers.length; i += 1) {
      const r = scene.circles[i].amp * scale;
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

    // Traced curve: the part so far during the first loop, the whole curve once it is done or paused.
    if (scene.traced.length > 1) {
      ctx.lineWidth = TRACE_WIDTH;
      ctx.strokeStyle = colors.trace;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';
      path(scene.traced, false);
      ctx.stroke();
    }

    ctx.fillStyle = colors.trace;
    ctx.beginPath();
    ctx.arc(px(state.tip.x), py(state.tip.y), 3.5, 0, Math.PI * 2);
    ctx.fill();
  }
}
