// @vitest-environment jsdom
import { act, createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Slider } from './Slider';
import { trackScale } from './trackScale';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('trackScale (D-028)', () => {
  const scale = trackScale(1, 256, 32);

  it('puts the first half of the track at 1 to 32 and the second half at 32 to 256', () => {
    expect(scale.toValue(0)).toBe(1);
    expect(scale.toValue(scale.steps / 2)).toBe(32);
    expect(scale.toValue(scale.steps)).toBe(256);
  });

  it('can choose every whole number from 1 to 256, and a position never gives a smaller value than the one before', () => {
    const reached = new Set<number>();
    let last = 0;
    for (let p = 0; p <= scale.steps; p += 1) {
      const v = scale.toValue(p);
      expect(v).toBeGreaterThanOrEqual(last);
      last = v;
      reached.add(v);
    }
    expect(reached.size).toBe(256);
    for (let v = 1; v <= 256; v += 1) {
      expect(scale.toValue(scale.toPosition(v))).toBe(v);
    }
  });

  it('is evenly spaced when no middle value is given', () => {
    const even = trackScale(1, 10);
    expect(even.steps).toBe(9);
    expect(even.toValue(4)).toBe(5);
    expect(even.toPosition(5)).toBe(4);
  });
});

describe('Slider', () => {
  let container: HTMLDivElement;
  let root: Root;
  let seen: number[];

  function Harness({ start = 4 }: { start?: number }) {
    const [value, setValue] = useState(start);
    return createElement(Slider, {
      label: 'Circles',
      value,
      min: 1,
      max: 256,
      midValue: 32,
      onChange: (v: number) => {
        seen.push(v);
        setValue(v);
      },
    });
  }

  beforeEach(() => {
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    seen = [];
  });
  afterEach(() => {
    act(() => root.unmount());
    container.remove();
  });

  const input = () => container.querySelector('input') as HTMLInputElement;
  const press = (key: string) =>
    act(() => {
      input().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    });

  it('gives screen readers the real number of circles, not the position on the track', () => {
    act(() => root.render(createElement(Harness, { start: 100 })));
    expect(input().getAttribute('aria-valuenow')).toBe('100');
    expect(input().getAttribute('aria-valuetext')).toBe('100');
    expect(input().getAttribute('aria-valuemin')).toBe('1');
    expect(input().getAttribute('aria-valuemax')).toBe('256');
    expect(input().value).not.toBe('100');
  });

  it('moves exactly one circle with the arrow keys, and Home and End go to 1 and 256', () => {
    act(() => root.render(createElement(Harness, { start: 10 })));
    press('ArrowRight');
    press('ArrowUp');
    press('ArrowLeft');
    press('ArrowDown');
    press('ArrowDown');
    expect(seen).toEqual([11, 12, 11, 10, 9]);
    press('End');
    press('End');
    expect(seen.at(-1)).toBe(256);
    expect(input().getAttribute('aria-valuenow')).toBe('256');
    press('ArrowRight');
    expect(input().getAttribute('aria-valuenow')).toBe('256');
    press('Home');
    expect(input().getAttribute('aria-valuenow')).toBe('1');
    press('ArrowLeft');
    expect(input().getAttribute('aria-valuenow')).toBe('1');
  });

  it('keeps the label the same width for every value by giving the number a fixed width', () => {
    act(() => root.render(createElement(Harness, { start: 1 })));
    const b = container.querySelector('b') as HTMLElement;
    expect(b.style.width).toBe('2.1em');
    expect(container.querySelector('label')?.textContent).toBe('Circles 1 / 256');
  });
});
