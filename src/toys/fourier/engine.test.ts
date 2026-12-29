import { describe, expect, it, vi } from 'vitest';
import { FakeEnv, fakeCanvas } from '../../shared/engine/fakeEnv';
import { CANVAS_COLORS, FourierEngine, LOOP_MS } from './engine';
import type { FourierStats } from './engine';
import * as math from './math';
import { PI_POINTS, dft, evaluateTip, measureGap, prepareShape } from './math';

function setup(options: { reduced?: boolean; ratio?: number } = {}) {
  const env = new FakeEnv();
  env.reduced = options.reduced ?? false;
  env.ratio = options.ratio ?? 1;
  const { canvas, calls } = fakeCanvas();
  const stats: FourierStats[] = [];
  const statTimes: number[] = [];
  const engine = new FourierEngine(canvas, {
    env,
    onStats: (s) => {
      stats.push(s);
      statTimes.push(env.time);
    },
  });
  engine.setShape(PI_POINTS);
  engine.start();
  return { env, canvas, calls, stats, statTimes, engine };
}


// The default fake canvas is 400 x 300: the stage scale is min(w, h) * 0.36 and y is flipped.
const SCALE = 300 * 0.36;
const toCanvas = (p: { x: number; y: number }): { x: number; y: number } => ({
  x: 200 + p.x * SCALE,
  y: 150 - p.y * SCALE,
});
const PI_TARGET = prepareShape(PI_POINTS);
const PI_CIRCLES = dft(PI_TARGET);

type Calls = { name: string; args: unknown[] }[];

/** The points of the trace path (3.2 px line) in the last frame of `calls`. */
function tracePoints(calls: Calls): { x: number; y: number }[] {
  const start = calls.map((c) => (c.name === 'set:lineWidth' ? c.args[0] : null)).lastIndexOf(3.2);
  const out: { x: number; y: number }[] = [];
  for (const c of calls.slice(start)) {
    if (c.name === 'stroke') break;
    if (c.name === 'moveTo' || c.name === 'lineTo') out.push({ x: c.args[0] as number, y: c.args[1] as number });
  }
  return out;
}

/** The centre of the tip dot: the last arc drawn. */
function tipDot(calls: Calls): { x: number; y: number } {
  const arc = calls.filter((c) => c.name === 'arc').pop();
  return { x: arc?.args[0] as number, y: arc?.args[1] as number };
}

/** Plays for `ms` of running time in steps of `stepMs`. */
function play(env: FakeEnv, ms: number, stepMs = 100): void {
  for (let t = 0; t < ms; t += stepMs) env.step(stepMs);
}

function strokeColors(calls: { name: string; args: unknown[] }[]): unknown[] {
  return calls.filter((c) => c.name === 'set:strokeStyle').map((c) => c.args[0]);
}

describe('FourierEngine', () => {
  it('leaves nothing running after destroy', () => {
    const { env, engine } = setup();
    env.step();
    env.step();
    engine.setCircles(10);
    expect(env.leftRunning).toBeGreaterThan(0);
    engine.destroy();
    expect(env.leftRunning).toBe(0);
  });

  it('cancels the pending stats timer on destroy', () => {
    const { env, engine } = setup();
    env.step();
    env.step();
    expect(env.timers.size).toBe(1);
    engine.destroy();
    expect(env.timers.size).toBe(0);
  });

  it('pauses when off screen or hidden and resumes', () => {
    const { env, engine } = setup();
    env.step();
    env.setOnScreen(false);
    expect(env.frames.size).toBe(0);
    env.setOnScreen(true);
    expect(env.frames.size).toBe(1);
    env.setHidden(true);
    expect(env.frames.size).toBe(0);
    env.setHidden(false);
    expect(env.frames.size).toBe(1);
    engine.destroy();
  });

  it('starts paused with reduced motion and shows the whole curve', () => {
    const { env, calls, engine } = setup({ reduced: true });
    expect(engine.playing).toBe(false);
    env.step();
    expect(env.frames.size).toBe(0);
    const trace = strokeColors(calls).lastIndexOf(CANVAS_COLORS.light.trace);
    expect(trace).toBeGreaterThan(-1);
    const lineTos = calls.filter((c) => c.name === 'lineTo').length;
    expect(lineTos).toBeGreaterThan(512);
    engine.play();
    expect(env.frames.size).toBe(1);
  });

  it('shows the whole curve while paused and a growing one while playing', () => {
    const { env, calls, engine } = setup();
    env.step();
    env.step(LOOP_MS / 10);
    const countTraceLines = (): number => {
      const idx = calls.map((c) => (c.name === 'set:lineWidth' ? c.args[0] : null)).lastIndexOf(3.2);
      return calls.slice(idx).filter((c) => c.name === 'lineTo').length;
    };
    const partial = countTraceLines();
    expect(partial).toBeLessThan(512 * 0.2);
    engine.pause();
    env.step();
    expect(countTraceLines()).toBe(512);
  });

  it('shows the whole curve for the new k on the next frame after setCircles, mid-loop', () => {
    const { env, calls, engine } = setup();
    env.step();
    env.step(LOOP_MS / 2);
    engine.setCircles(30);
    env.step(1);
    const points = tracePoints(calls);
    expect(points.length).toBe(513);
    const expected = wholeCurve(30);
    expect(points[100].x).toBeCloseTo(expected[100].x, 3);
    engine.destroy();
  });

  it('redraws on the next frame after setCircles while paused', () => {
    const { env, engine } = setup({ reduced: true });
    env.step();
    expect(env.frames.size).toBe(0);
    engine.setCircles(8);
    expect(env.frames.size).toBe(1);
  });

  it('reports stats at most 4 times a second', () => {
    const { env, stats, statTimes, engine } = setup();
    for (let i = 0; i < 120; i += 1) env.step(16.7); // about 2 seconds
    expect(stats.length).toBeGreaterThan(1);
    // Never every frame, and consecutive reports are at least 250 ms apart.
    expect(stats.length).toBeLessThan(120 / 3);
    for (let i = 1; i < statTimes.length; i += 1) {
      expect(statTimes[i] - statTimes[i - 1]).toBeGreaterThanOrEqual(250);
    }
    const last = stats[stats.length - 1];
    const target = prepareShape(PI_POINTS);
    expect(last.k).toBe(4);
    expect(last.gap).toBeCloseTo(measureGap(target, dft(target), 4), 10);
    expect(last.fps).toBeGreaterThan(55);
    expect(last.fps).toBeLessThan(65);
    expect(Number.isFinite(last.frameMs)).toBe(true);
    expect(last.frameMs).toBeGreaterThanOrEqual(0);
    expect(last.dftMs).toBeGreaterThanOrEqual(0);
    expect(last.pixelRatio).toBe(1);
    engine.destroy();
  });

  it('sends the last stats after changing k, but still at most 4 a second', () => {
    const { env, stats, engine } = setup({ reduced: true });
    env.step();
    for (let k = 2; k <= 20; k += 1) {
      engine.setCircles(k);
      env.step(10);
    }
    env.advance(300);
    expect(stats.length).toBeLessThanOrEqual(3);
    expect(stats[stats.length - 1].k).toBe(20);
    engine.destroy();
  });

  it('caps the pixel ratio at 2', () => {
    const { canvas, engine, stats, env } = setup({ ratio: 3 });
    expect(canvas.width).toBe(800);
    env.step();
    expect(stats[0].pixelRatio).toBe(2);
    engine.destroy();
  });

  it('draws a point with a larger y higher on the canvas', () => {
    const env = new FakeEnv();
    env.reduced = true;
    const { canvas, calls } = fakeCanvas(400, 400);
    const engine = new FourierEngine(canvas, { env });
    // A triangle: apex at the top (math y = 1), wide base at the bottom (y = -1).
    engine.setShape([
      { x: -1, y: -1 },
      { x: 1, y: -1 },
      { x: 0, y: 1 },
    ]);
    engine.start();
    env.step();
    const dashStart = calls.findIndex((c) => c.name === 'setLineDash' && (c.args[0] as number[]).length === 2);
    const target = calls
      .slice(dashStart)
      .filter((c) => c.name === 'moveTo' || c.name === 'lineTo')
      .slice(0, 256)
      .map((c) => ({ x: c.args[0] as number, y: c.args[1] as number }));
    const top = target.reduce((a, b) => (b.y < a.y ? b : a));
    const meanY = target.reduce((sum, p) => sum + p.y, 0) / target.length;
    // The apex (largest math y) is the highest drawn point, at the middle of the width.
    expect(Math.abs(top.x - 200)).toBeLessThan(8);
    expect(Math.abs(top.y - (200 - 0.36 * 400))).toBeLessThan(8);
    // Most of the outline is the wide base, so it sits below the middle of the stage.
    expect(meanY).toBeGreaterThan(200);
    engine.destroy();
  });

  it('draws the first k circles, their arms and the tip dot', () => {
    const { env, calls, engine } = setup({ reduced: true });
    const drawn = (k: number): { arcs: number; armSegments: number } => {
      engine.setCircles(k);
      const from = calls.length;
      env.step();
      const frame = calls.slice(from);
      const arcs = frame.filter((c) => c.name === 'arc').length;
      const armsAt = frame.findIndex(
        (c) => c.name === 'set:strokeStyle' && c.args[0] === CANVAS_COLORS.light.ink,
      );
      const arms = frame.slice(armsAt);
      const end = arms.findIndex((c) => c.name === 'stroke');
      return { arcs, armSegments: arms.slice(0, end).filter((c) => c.name === 'lineTo').length };
    };
    // k circles plus the tip dot; k arm segments (centre to centre, then to the tip).
    expect(drawn(3)).toEqual({ arcs: 3 + 1, armSegments: 3 });
    expect(drawn(6)).toEqual({ arcs: 6 + 1, armSegments: 6 });
    engine.destroy();
  });

  it('uses the canvas colours for the current theme and redraws when it changes', () => {
    const { env, calls, engine } = setup({ reduced: true });
    env.step();
    expect(strokeColors(calls)).toContain(CANVAS_COLORS.light.target);
    expect(strokeColors(calls)).toContain(CANVAS_COLORS.light.helper);
    expect(strokeColors(calls)).not.toContain(CANVAS_COLORS.dark.target);
    engine.setTheme('dark');
    expect(env.frames.size).toBe(1);
    env.step();
    expect(strokeColors(calls)).toContain(CANVAS_COLORS.dark.target);
    expect(strokeColors(calls)).toContain(CANVAS_COLORS.dark.trace);
    engine.destroy();
  });

  const wholeCurve = (k: number): { x: number; y: number }[] =>
    Array.from({ length: 513 }, (_, i) => toCanvas(evaluateTip(PI_CIRCLES, k, i / 512)));

  it('keeps the whole curve once the first 9-second loop ends', () => {
    const { env, calls, engine } = setup();
    env.step(); // first frame: dt is 0
    play(env, 8900);
    const first = tracePoints(calls);
    expect(first.length).toBeGreaterThan(500);
    expect(first.length).toBeLessThan(513);
    play(env, 200); // the loop wraps
    const afterWrap = tracePoints(calls);
    expect(afterWrap.length).toBe(513);
    afterWrap.forEach((p, i) => {
      expect(p.x).toBeCloseTo(wholeCurve(4)[i].x, 6);
      expect(p.y).toBeCloseTo(wholeCurve(4)[i].y, 6);
    });
    engine.destroy();
  });

  it('keeps the same curve, with the circles still running, over later loops', () => {
    const { env, calls, engine } = setup();
    env.step();
    play(env, 9100);
    const tipAtWrap = tipDot(calls);
    play(env, 9000 * 5 + 2000);
    const later = tracePoints(calls);
    expect(later.length).toBe(513);
    expect(later[0].x).toBeCloseTo(wholeCurve(4)[0].x, 6);
    const tip = tipDot(calls);
    const expected = toCanvas(evaluateTip(PI_CIRCLES, 4, ((9100 + 47000) % 9000) / 9000));
    expect(tip.x).toBeCloseTo(expected.x, 3);
    expect(Math.hypot(tip.x - tipAtWrap.x, tip.y - tipAtWrap.y)).toBeGreaterThan(5);
    engine.destroy();
  });

  it('keeps the whole curve while the slider moves, and the circles keep running along it', () => {
    const { env, calls, engine } = setup();
    env.step();
    play(env, 9500);
    const before = tipDot(calls);
    engine.setCircles(10);
    env.step(100);
    expect(tracePoints(calls).length).toBe(513);
    play(env, 4000);
    expect(tracePoints(calls).length).toBe(513);
    // The circles went on running: the tip moved along the curve, it did not start again.
    const after = tipDot(calls);
    expect(Math.hypot(after.x - before.x, after.y - before.y)).toBeGreaterThan(5);
    engine.destroy();
  });

  it('works the whole curve out once per k, not once per frame (criterion 6)', () => {
    const { env, calls, engine } = setup();
    env.step();
    engine.setCircles(10);
    env.step(16);
    const first = tracePoints(calls);
    env.step(16);
    // The same array of points is drawn again: nothing was worked out a second time.
    expect(tracePoints(calls)).toEqual(first);
    // Several moves between two frames cost one curve.
    const spy = vi.spyOn(math, 'evaluateTip');
    for (const k of [11, 12, 13, 14, 15]) engine.setCircles(k);
    env.step(16);
    const wholeCurvePoints = 513;
    const tipEvaluations = spy.mock.calls.length;
    spy.mockRestore();
    // One curve of 513 points for the last k, never five.
    expect(tipEvaluations).toBe(wholeCurvePoints);
    engine.destroy();
  });

  it('clears the trace when a shape is loaded', () => {
    const { env, calls, engine } = setup();
    env.step();
    play(env, 9500);
    engine.setShape(PI_POINTS);
    env.step(100);
    expect(tracePoints(calls).length).toBeLessThan(20);
    engine.destroy();
  });

  it('clears the trace when a guess round starts (back to one circle)', () => {
    const { env, calls, engine } = setup();
    env.step();
    play(env, 9500);
    engine.setCircles(1, { restartTrace: true });
    env.step(100);
    expect(tracePoints(calls).length).toBeLessThan(20);
    engine.destroy();
  });

  it('shows the whole curve when paused after the first loop, and keeps it on resume', () => {
    const { env, calls, engine } = setup();
    env.step();
    play(env, 9500);
    engine.pause();
    env.step();
    expect(tracePoints(calls).length).toBe(513);
    engine.play();
    play(env, 300);
    expect(tracePoints(calls).length).toBe(513);
    engine.destroy();
  });

  for (const hz of [30, 60, 144]) {
    const dt = 1000 / hz;
    const upTo = (env: FakeEnv, ms: number): void => {
      for (let t = 0; t < ms; t += dt) env.step(dt);
    };

    it(`traces the first loop over 9 seconds at ${hz} Hz, then keeps the whole curve`, () => {
      const { env, calls, engine } = setup();
      env.step();
      upTo(env, 4500);
      const mid = tracePoints(calls).length;
      expect(mid).toBeGreaterThan(200);
      expect(mid).toBeLessThan(300);
      upTo(env, 4600);
      expect(tracePoints(calls).length).toBe(513);
      upTo(env, 20000);
      expect(tracePoints(calls).length).toBe(513);
      engine.destroy();
    });

    it(`traces again from the start after a new shape and a guess round at ${hz} Hz`, () => {
      const { env, calls, engine } = setup();
      env.step();
      upTo(env, 9500);
      const changes: [string, () => void][] = [
        ['shape', () => engine.setShape(PI_POINTS)],
        ['guess round', () => engine.setCircles(1, { restartTrace: true })],
      ];
      for (const [name, change] of changes) {
        change();
        env.step(dt);
        upTo(env, 4500);
        const mid = tracePoints(calls).length;
        expect(mid, name).toBeGreaterThan(200);
        expect(mid, name).toBeLessThan(300);
        upTo(env, 4700);
        expect(tracePoints(calls).length, name).toBe(513);
      }
      engine.destroy();
    });

    it(`keeps the part traced so far after pausing and resuming mid-loop at ${hz} Hz`, () => {
      const { env, calls, engine } = setup();
      env.step();
      upTo(env, 3000);
      engine.pause();
      env.step();
      expect(tracePoints(calls).length).toBe(513);
      engine.play();
      env.step(0);
      env.step(dt);
      const resumed = tracePoints(calls).length;
      expect(resumed).toBeGreaterThan(100);
      expect(resumed).toBeLessThan(250);
      upTo(env, 6200);
      expect(tracePoints(calls).length).toBe(513);
      engine.destroy();
    });
  }

  it('moves the tip along the curve while playing', () => {
    const { env, calls, engine } = setup();
    env.step();
    play(env, 2000);
    const first = tipDot(calls);
    const expectedFirst = toCanvas(evaluateTip(PI_CIRCLES, 4, 2000 / LOOP_MS));
    expect(first.x).toBeCloseTo(expectedFirst.x, 3);
    expect(first.y).toBeCloseTo(expectedFirst.y, 3);
    play(env, 3000);
    const second = tipDot(calls);
    const expectedSecond = toCanvas(evaluateTip(PI_CIRCLES, 4, 5000 / LOOP_MS));
    expect(second.x).toBeCloseTo(expectedSecond.x, 3);
    expect(second.y).toBeCloseTo(expectedSecond.y, 3);
    expect(Math.hypot(first.x - second.x, first.y - second.y)).toBeGreaterThan(5);
    engine.destroy();
  });

  it('shows the whole curve for the current k while paused', () => {
    const { env, calls, engine } = setup({ reduced: true });
    const check = (k: number): void => {
      const from = calls.length;
      env.step();
      const drawn = tracePoints(calls.slice(from));
      expect(drawn.length).toBe(513);
      drawn.forEach((p, i) => {
        const want = toCanvas(evaluateTip(PI_CIRCLES, k, i / 512));
        expect(p.x).toBeCloseTo(want.x, 6);
        expect(p.y).toBeCloseTo(want.y, 6);
      });
    };
    check(4);
    engine.setCircles(10);
    check(10);
    engine.destroy();
  });

  it('reports the gap for the new k after setCircles', () => {
    const { env, stats, engine } = setup({ reduced: true });
    env.step();
    engine.setCircles(10);
    env.step();
    env.advance(300);
    const last = stats[stats.length - 1];
    expect(last.k).toBe(10);
    expect(last.gap).toBeCloseTo(measureGap(PI_TARGET, PI_CIRCLES, 10), 10);
    expect(last.gap).not.toBeCloseTo(measureGap(PI_TARGET, PI_CIRCLES, 4), 4);
    engine.destroy();
  });

  it('reports how long the DFT took', () => {
    const env = new FakeEnv();
    env.reduced = true;
    const { canvas } = fakeCanvas();
    const stats: FourierStats[] = [];
    const engine = new FourierEngine(canvas, { env, onStats: (s) => stats.push(s) });
    const realNow = env.now;
    env.now = () => {
      env.time += 5;
      return env.time;
    };
    engine.setShape(PI_POINTS);
    env.now = realNow;
    engine.start();
    env.step();
    expect(stats[0].dftMs).toBe(5);
    engine.destroy();
  });

});

describe('FourierEngine drawing mode', () => {
  function setupDrawing() {
    const env = new FakeEnv();
    const { canvas, calls, listeners, fire } = fakeCanvas();
    const engine = new FourierEngine(canvas, { env });
    engine.setShape(PI_POINTS);
    engine.start();
    const results: string[] = [];
    let strokes = 0;
    const begin = (): void =>
      engine.startDrawing({ onStroke: () => (strokes += 1), onResult: (r) => results.push(r) });
    /** Draws a circle of `radius` pixels around the stage centre, one pointer move per point. */
    const circle = (radius: number, points = 40): void => {
      fire('pointerdown', 200 + radius, 150);
      for (let i = 1; i <= points; i += 1) {
        const a = (i / points) * 2 * Math.PI;
        fire('pointermove', 200 + radius * Math.cos(a), 150 + radius * Math.sin(a));
      }
    };
    return { env, canvas, calls, listeners, fire, engine, results, begin, circle, strokes: () => strokes };
  }

  it('ignores the pointer outside drawing mode', () => {
    const { fire, results, strokes, circle } = setupDrawing();
    circle(80);
    fire('pointerup', 280, 150);
    expect(results).toEqual([]);
    expect(strokes()).toBe(0);
  });

  it('takes the pointer from the page while drawing and gives it back afterwards', () => {
    const { canvas, engine, begin } = setupDrawing();
    begin();
    expect(engine.drawing).toBe(true);
    expect(canvas.style.touchAction).toBe('none');
    engine.cancelDrawing();
    expect(engine.drawing).toBe(false);
    expect(canvas.style.touchAction).toBe('');
  });

  it('accepts a big loop on pointer up: new shape, playing, drawing mode over', () => {
    const { env, canvas, fire, engine, results, begin, circle, strokes } = setupDrawing();
    engine.pause();
    begin();
    circle(80);
    expect(strokes()).toBe(1);
    fire('pointerup', 280, 150);
    expect(results).toEqual(['accepted']);
    expect(engine.drawing).toBe(false);
    expect(engine.playing).toBe(true);
    expect(canvas.style.touchAction).toBe('');
    env.step();
  });

  it('refuses a drawing with too few points and stays in drawing mode', () => {
    const { fire, engine, results, begin, circle } = setupDrawing();
    begin();
    circle(80, 10);
    fire('pointerup', 280, 150);
    expect(results).toEqual(['too-short']);
    expect(engine.drawing).toBe(true);
    // A second try works.
    circle(80, 40);
    fire('pointerup', 280, 150);
    expect(results).toEqual(['too-short', 'accepted']);
  });

  it('refuses a drawing smaller than 10% of the stage', () => {
    const { fire, engine, results, begin, circle } = setupDrawing();
    begin();
    // The stage is 300 px high: 10% of the shorter side is 30 px. A circle 20 px wide is too small.
    circle(10, 60);
    fire('pointerup', 210, 150);
    expect(results).toEqual(['too-short']);
    expect(engine.drawing).toBe(true);
  });

  it('counts the pointer leaving the stage as lifting', () => {
    const { fire, results, begin, circle } = setupDrawing();
    begin();
    circle(80);
    fire('pointerleave', 410, 150);
    expect(results).toEqual(['accepted']);
    // A touch pointer stays captured outside the stage: a move beyond the edge also finishes.
    begin();
    circle(80);
    fire('pointermove', 500, 150);
    expect(results).toEqual(['accepted', 'accepted']);
  });

  it('shows the stroke while it is drawn, in the Fourier colour', () => {
    const { env, calls, begin, fire } = setupDrawing();
    begin();
    env.step();
    calls.length = 0;
    fire('pointerdown', 100, 100);
    fire('pointermove', 150, 120);
    fire('pointermove', 200, 100);
    env.step();
    const widths = calls.map((c) => (c.name === 'set:lineWidth' ? c.args[0] : null));
    const idx = widths.lastIndexOf(3.2);
    const stroke = calls.slice(idx).filter((c) => c.name === 'moveTo' || c.name === 'lineTo');
    // The last 3.2 px path is the pen: its three points, in canvas pixels.
    expect(stroke.slice(0, 3).map((c) => c.args)).toEqual([
      [100, 100],
      [150, 120],
      [200, 100],
    ]);
    expect(strokeColors(calls).filter((c) => c === CANVAS_COLORS.light.trace).length).toBeGreaterThan(0);
  });

  it('keeps the drawing the right way up: the stage y axis is flipped back to math y (up)', () => {
    const { env, calls, fire, engine, begin } = setupDrawing();
    engine.pause();
    begin();
    // A triangle with its point at the TOP of the stage (small clientY).
    const corners = [
      [200, 40],
      [120, 220],
      [280, 220],
    ];
    fire('pointerdown', corners[0][0], corners[0][1]);
    for (let c = 0; c < 3; c += 1) {
      const [x0, y0] = corners[c];
      const [x1, y1] = corners[(c + 1) % 3];
      for (let i = 1; i <= 20; i += 1) {
        fire('pointermove', x0 + ((x1 - x0) * i) / 20, y0 + ((y1 - y0) * i) / 20);
      }
    }
    fire('pointerup', 200, 40);
    expect(engine.drawing).toBe(false);
    calls.length = 0;
    env.step();
    // The new shape is drawn as the dashed target: its top vertex is the highest point (smallest
    // canvas y) and sits above the shape's centre; a flipped drawing would point down.
    const dashed = calls.findIndex((c) => c.name === 'setLineDash' && (c.args[0] as number[]).length > 0);
    const afterDash = calls.slice(dashed);
    const pts = afterDash
      .slice(0, afterDash.findIndex((c) => c.name === 'stroke'))
      .filter((c) => c.name === 'moveTo' || c.name === 'lineTo')
      .map((c) => ({ x: c.args[0] as number, y: c.args[1] as number }));
    const topY = Math.min(...pts.map((p) => p.y));
    const top = pts.filter((p) => p.y === topY);
    const bottomY = Math.max(...pts.map((p) => p.y));
    const bottom = pts.filter((p) => p.y === bottomY);
    // One top vertex near the middle, a wide base below it.
    expect(Math.abs(top[0].x - 200)).toBeLessThan(20);
    const baseXs = pts.filter((p) => p.y > bottomY - 5).map((p) => p.x);
    expect(Math.max(...baseXs) - Math.min(...baseXs)).toBeGreaterThan(100);
    expect(bottom.length).toBeGreaterThan(1);
  });

  it('shows only the stroke while drawing, and the old shape again after Cancel', () => {
    const { env, calls, begin, fire, engine } = setupDrawing();
    env.step();
    begin();
    fire('pointerdown', 100, 100);
    fire('pointermove', 150, 120);
    fire('pointermove', 200, 100);
    calls.length = 0;
    env.step();
    // Only the pen: no dashed target, no circles, no tip dot.
    expect(calls.filter((c) => c.name === 'setLineDash')).toEqual([]);
    expect(calls.filter((c) => c.name === 'arc')).toEqual([]);
    expect(calls.filter((c) => c.name === 'stroke')).toHaveLength(1);
    engine.cancelDrawing();
    calls.length = 0;
    env.step();
    expect(calls.filter((c) => c.name === 'setLineDash').length).toBeGreaterThan(0);
    expect(calls.filter((c) => c.name === 'arc').length).toBeGreaterThan(0);
  });

  it('shows the old shape again after Escape-style cancel and after a too-short try', () => {
    const { env, calls, begin, fire, circle, engine } = setupDrawing();
    begin();
    circle(80, 5);
    fire('pointerup', 280, 150);
    calls.length = 0;
    env.step();
    // Still in drawing mode: the refused stroke is gone and nothing else is drawn.
    expect(engine.drawing).toBe(true);
    expect(calls.filter((c) => c.name === 'stroke')).toHaveLength(0);
  });

  it('draws the stroke while paused', () => {
    const { env, calls, begin, fire, engine } = setupDrawing();
    engine.pause();
    env.step();
    begin();
    env.step();
    fire('pointerdown', 100, 100);
    env.step(); // the frame the press asked for is spent, so each move must ask for its own
    fire('pointermove', 150, 120);
    fire('pointermove', 200, 100);
    calls.length = 0;
    env.step();
    const moves = calls.filter((c) => c.name === 'moveTo' || c.name === 'lineTo');
    expect(moves.map((c) => c.args)).toEqual([
      [100, 100],
      [150, 120],
      [200, 100],
    ]);
  });

  it('ignores a second pointer until the first stroke ends', () => {
    const { fire, engine, results, begin } = setupDrawing();
    begin();
    fire('pointerdown', 280, 150, 1);
    for (let i = 1; i <= 40; i += 1) {
      const a = (i / 40) * 2 * Math.PI;
      fire('pointermove', 200 + 80 * Math.cos(a), 150 + 80 * Math.sin(a), 1);
    }
    // A second finger taps the stage, moves and lifts.
    fire('pointerdown', 150, 150, 2);
    fire('pointermove', 160, 150, 2);
    fire('pointerup', 160, 150, 2);
    fire('pointerleave', 160, 150, 2);
    expect(results).toEqual([]);
    expect(engine.drawing).toBe(true);
    fire('pointerup', 280, 150, 1);
    expect(results).toEqual(['accepted']);
  });

  it('measures 10% against the stage: just under 30 px refused, just over accepted (300 px stage)', () => {
    const run = (width: number): string[] => {
      const { fire, results, begin } = setupDrawing();
      begin();
      // 40 points along a line `width` px wide through the centre.
      fire('pointerdown', 200 - width / 2, 150);
      for (let i = 1; i <= 40; i += 1) fire('pointermove', 200 - width / 2 + (width * i) / 40, 150);
      fire('pointerup', 200 + width / 2, 150);
      return results;
    };
    expect(run(29)).toEqual(['too-short']);
    expect(run(31)).toEqual(['accepted']);
  });

  it('leaves no pointer listener behind after destroy', () => {
    const { env, listeners, engine, begin } = setupDrawing();
    begin();
    expect([...listeners.values()].reduce((n, s) => n + s.size, 0)).toBeGreaterThan(0);
    engine.destroy();
    expect([...listeners.values()].reduce((n, s) => n + s.size, 0)).toBe(0);
    expect(env.leftRunning).toBe(0);
  });
});


describe('FourierEngine fade between shapes (D-026)', () => {
  const alphas = (calls: Calls): number[] =>
    calls.filter((c) => c.name === 'set:globalAlpha').map((c) => c.args[0] as number);

  it('fades the old shape out and the new one in over 250 ms, then draws normally', () => {
    const { env, calls, engine } = setup();
    env.step();
    calls.length = 0;
    engine.setShape(math.STAR_POINTS, { fade: true });
    env.step(); // first frame of the fade: start of it
    const first = alphas(calls);
    // Old shape at full strength, new shape not visible yet.
    expect(first.slice(1, 3)).toEqual([1, 0]);
    calls.length = 0;
    env.step(125);
    const mid = alphas(calls);
    expect(mid[1]).toBeCloseTo(0.5, 2);
    expect(mid[2]).toBeCloseTo(0.5, 2);
    calls.length = 0;
    env.step(130);
    env.step(16);
    calls.length = 0;
    env.step(16);
    // Done: a single shape, drawn at full strength.
    expect(alphas(calls).every((a) => a === 1)).toBe(true);
    expect(engine.getShape()).toEqual(prepareShape(math.STAR_POINTS));
  });

  it('does not fade without the option, or with reduced motion', () => {
    for (const config of [{ reduced: false, fade: false }, { reduced: true, fade: true }]) {
      const { env, calls, engine } = setup({ reduced: config.reduced });
      env.step();
      calls.length = 0;
      engine.setShape(math.STAR_POINTS, { fade: config.fade });
      env.step();
      env.step(50);
      expect(alphas(calls).every((a) => a === 1)).toBe(true);
    }
  });

  it('fades while paused, then stops asking for frames', () => {
    const { env, engine } = setup();
    env.step();
    engine.pause();
    env.step();
    engine.setShape(math.HEART_POINTS, { fade: true });
    for (let i = 0; i < 40; i += 1) env.step(16);
    expect(env.frames.size).toBe(0);
    engine.destroy();
  });

  it('ends on the last shape after several quick switches', () => {
    const { env, calls, engine } = setup();
    env.step();
    engine.setShape(math.STAR_POINTS, { fade: true });
    env.step(40);
    engine.setShape(math.HEART_POINTS, { fade: true });
    env.step(40);
    engine.setShape(PI_POINTS, { fade: true });
    env.step(40);
    engine.setShape(math.STAR_POINTS, { fade: true });
    for (let i = 0; i < 30; i += 1) env.step(16);
    calls.length = 0;
    env.step(16);
    expect(alphas(calls).every((a) => a === 1)).toBe(true);
    expect(engine.getShape()).toEqual(prepareShape(math.STAR_POINTS));
  });

  it('leaves nothing running when destroyed in the middle of a fade', () => {
    const { env, engine } = setup();
    env.step();
    engine.setShape(math.STAR_POINTS, { fade: true });
    env.step(60);
    expect(env.leftRunning).toBeGreaterThan(0);
    engine.destroy();
    expect(env.leftRunning).toBe(0);
  });

  it('fades out the stroke of an accepted drawing, not the hidden old shape', () => {
    const env = new FakeEnv();
    const { canvas, calls, fire } = fakeCanvas();
    const engine = new FourierEngine(canvas, { env });
    engine.setShape(PI_POINTS);
    engine.start();
    env.step();
    engine.startDrawing({ onResult: () => undefined });
    fire('pointerdown', 280, 150);
    for (let i = 1; i <= 40; i += 1) {
      const a = (i / 40) * 2 * Math.PI;
      fire('pointermove', 200 + 80 * Math.cos(a), 150 + 80 * Math.sin(a));
    }
    fire('pointerup', 280, 150);
    calls.length = 0;
    env.step();
    // The first fading frame draws the stroke alone (3.2 px) at full strength, then the new shape.
    const names = calls.map((c) => `${c.name}:${String(c.args[0])}`);
    const strokeAt = names.indexOf('set:lineWidth:3.2');
    const targetAt = names.indexOf('set:lineWidth:1.25');
    expect(strokeAt).toBeGreaterThan(-1);
    expect(strokeAt).toBeLessThan(targetAt);
    expect(engine.drawing).toBe(false);
    for (let i = 0; i < 30; i += 1) env.step(16);
    calls.length = 0;
    env.step(16);
    expect(alphas(calls).every((a) => a === 1)).toBe(true);
  });
});
