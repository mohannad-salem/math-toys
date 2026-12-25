import { describe, expect, it, vi } from 'vitest';
import { FakeEnv } from './fakeEnv';
import { EngineLifecycle } from './lifecycle';
import type { FrameInfo } from './lifecycle';
import { Throttle } from './throttle';

function setup(reduced = false) {
  const env = new FakeEnv();
  env.reduced = reduced;
  const frames: FrameInfo[] = [];
  const lifecycle = new EngineLifecycle({
    target: {} as Element,
    env,
    onFrame: (f) => frames.push(f),
    onResize: () => {},
  });
  return { env, frames, lifecycle };
}

describe('EngineLifecycle', () => {
  it('starts running on start', () => {
    const { env, frames, lifecycle } = setup();
    lifecycle.start();
    env.step();
    env.step();
    expect(frames.length).toBe(2);
    expect(frames[1].running).toBe(true);
    expect(frames[1].dt).toBe(16);
  });

  it('leaves nothing running after destroy', () => {
    const { env, lifecycle } = setup();
    lifecycle.start();
    env.step();
    expect(env.leftRunning).toBeGreaterThan(0);
    lifecycle.destroy();
    expect(env.leftRunning).toBe(0);
    lifecycle.destroy();
    expect(env.leftRunning).toBe(0);
  });

  it('ignores calls after destroy', () => {
    const { env, frames, lifecycle } = setup();
    lifecycle.start();
    lifecycle.destroy();
    lifecycle.play();
    lifecycle.invalidate();
    env.step();
    expect(frames.length).toBe(0);
    expect(env.leftRunning).toBe(0);
  });

  it('pauses when off screen and resumes when back', () => {
    const { env, frames, lifecycle } = setup();
    lifecycle.start();
    env.step();
    env.setOnScreen(false);
    expect(lifecycle.running).toBe(false);
    expect(env.frames.size).toBe(0);
    const before = frames.length;
    env.step();
    expect(frames.length).toBe(before);
    env.setOnScreen(true);
    env.step();
    expect(frames[frames.length - 1].running).toBe(true);
    expect(frames[frames.length - 1].dt).toBe(0);
  });

  it('pauses when the tab is hidden and resumes when visible', () => {
    const { env, lifecycle } = setup();
    lifecycle.start();
    env.setHidden(true);
    expect(lifecycle.running).toBe(false);
    expect(env.frames.size).toBe(0);
    env.setHidden(false);
    expect(lifecycle.running).toBe(true);
    expect(env.frames.size).toBe(1);
  });

  it('does not resume by itself after the visitor paused', () => {
    const { env, lifecycle } = setup();
    lifecycle.start();
    lifecycle.pause();
    env.setHidden(true);
    env.setHidden(false);
    env.setOnScreen(false);
    env.setOnScreen(true);
    expect(lifecycle.running).toBe(false);
    lifecycle.play();
    expect(lifecycle.running).toBe(true);
  });

  it('starts paused with reduced motion and draws one finished frame', () => {
    const { env, frames, lifecycle } = setup(true);
    lifecycle.start();
    expect(lifecycle.playing).toBe(false);
    env.step();
    env.step();
    expect(frames).toEqual([{ time: 16, dt: 0, running: false }]);
    lifecycle.play();
    expect(lifecycle.running).toBe(true);
  });

  it('draws a paused frame when the visitor pauses', () => {
    const { env, frames, lifecycle } = setup();
    lifecycle.start();
    env.step();
    lifecycle.pause();
    env.step();
    expect(frames[frames.length - 1].running).toBe(false);
  });

  it('invalidate draws once while paused, without a loop', () => {
    const { env, frames, lifecycle } = setup(true);
    lifecycle.start();
    env.step();
    lifecycle.invalidate();
    lifecycle.invalidate();
    env.step();
    env.step();
    expect(frames.length).toBe(2);
  });
});

describe('Throttle', () => {
  it('sends at most once per interval and keeps the last value', () => {
    const env = new FakeEnv();
    const sent: number[] = [];
    const throttle = new Throttle<number>(env, 250, (v) => sent.push(v));
    throttle.push(1);
    env.advance(16);
    throttle.push(2);
    env.advance(16);
    throttle.push(3);
    expect(sent).toEqual([1]);
    env.advance(250);
    expect(sent).toEqual([1, 3]);
  });

  it('cancel drops the pending timer', () => {
    const env = new FakeEnv();
    const fn = vi.fn();
    const throttle = new Throttle<number>(env, 250, fn);
    throttle.push(1);
    throttle.push(2);
    throttle.cancel();
    expect(env.timers.size).toBe(0);
    env.advance(1000);
    expect(fn).toHaveBeenCalledTimes(1);
  });
});
