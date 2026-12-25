import { describe, expect, it } from 'vitest';
import { FakeEnv, fakeCanvas } from '../../shared/engine/fakeEnv';
import { CANVAS_COLORS, FourierEngine, LOOP_MS } from './engine';
import type { FourierStats } from './engine';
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

  it('clears the trace on setCircles', () => {
    const { env, calls, engine } = setup();
    env.step();
    env.step(LOOP_MS / 2);
    const idx = calls.length;
    engine.setCircles(30);
    env.step(1);
    const traceStart = calls
      .slice(idx)
      .map((c) => (c.name === 'set:lineWidth' ? c.args[0] : null))
      .indexOf(3.2);
    const lines = calls.slice(idx).slice(traceStart).filter((c) => c.name === 'lineTo').length;
    // Only the first point or two of the new trace exist, not the half loop drawn before.
    expect(lines).toBeLessThan(5);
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

  it('loops every 9 seconds', () => {
    const { env, calls, engine } = setup();
    env.step(); // first frame: dt is 0
    play(env, 8900);
    expect(tracePoints(calls).length).toBeGreaterThan(500);
    play(env, 200);
    const afterWrap = tracePoints(calls).length;
    expect(afterWrap).toBeGreaterThan(1);
    expect(afterWrap).toBeLessThan(20);
    engine.destroy();
  });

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
