import { describe, expect, it } from 'vitest';
import { FakeEnv, fakeCanvas } from '../../shared/engine/fakeEnv';
import { CANVAS_COLORS, FourierEngine, LOOP_MS } from './engine';
import type { FourierStats } from './engine';
import { PI_POINTS } from './math';

function setup(options: { reduced?: boolean; ratio?: number } = {}) {
  const env = new FakeEnv();
  env.reduced = options.reduced ?? false;
  env.ratio = options.ratio ?? 1;
  const { canvas, calls } = fakeCanvas();
  const stats: FourierStats[] = [];
  const engine = new FourierEngine(canvas, { env, onStats: (s) => stats.push(s) });
  engine.setShape(PI_POINTS);
  engine.start();
  return { env, canvas, calls, stats, engine };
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
    const { env, stats, engine } = setup();
    for (let i = 0; i < 120; i += 1) env.step(16.7); // about 2 seconds
    const seconds = env.time / 1000;
    expect(stats.length).toBeGreaterThan(0);
    expect(stats.length).toBeLessThanOrEqual(Math.ceil(seconds * 4) + 1);
    // Never every frame.
    expect(stats.length).toBeLessThan(120 / 3);
    const last = stats[stats.length - 1];
    expect(last.k).toBe(4);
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
    // A tall thin shape: top at y=1 (math), bottom at y=-1.
    engine.setShape([
      { x: -0.1, y: -1 },
      { x: 0.1, y: -1 },
      { x: 0.1, y: 1 },
      { x: -0.1, y: 1 },
    ]);
    engine.start();
    env.step();
    const dashStart = calls.findIndex((c) => c.name === 'setLineDash' && (c.args[0] as number[]).length === 2);
    const target = calls.slice(dashStart).filter((c) => c.name === 'moveTo' || c.name === 'lineTo');
    const ys = target.slice(0, 256).map((c) => c.args[1] as number);
    // The prepared shape's top edge (math y = 1) is drawn above the bottom edge (y = -1).
    expect(Math.min(...ys)).toBeLessThan(200);
    expect(Math.max(...ys)).toBeGreaterThan(200);
    expect(Math.min(...ys)).toBeCloseTo(200 - 0.36 * 400, 0);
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

  it('keeps the 9 second loop', () => {
    expect(LOOP_MS).toBe(9000);
  });
});
