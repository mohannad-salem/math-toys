// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useTheme } from './useTheme';

let root: Root;
let container: HTMLDivElement;
let deviceDark: boolean;
let listeners: Array<() => void>;

function Probe() {
  const { theme, toggle } = useTheme();
  return createElement('button', { onClick: toggle }, theme);
}

const shown = () => container.querySelector('button')?.textContent;
const pick = () => act(() => container.querySelector('button')?.click());

function changeDevice(dark: boolean): void {
  deviceDark = dark;
  act(() => listeners.forEach((l) => l()));
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  deviceDark = false;
  listeners = [];
  delete document.documentElement.dataset.theme;
  vi.stubGlobal('matchMedia', () => ({
    get matches() {
      return deviceDark;
    },
    addEventListener: (_: string, l: () => void) => listeners.push(l),
    removeEventListener: (_: string, l: () => void) => {
      listeners = listeners.filter((x) => x !== l);
    },
  }));
  container = document.createElement('div');
  root = createRoot(container);
  act(() => root.render(createElement(Probe)));
});

afterEach(() => {
  act(() => root.unmount());
  vi.unstubAllGlobals();
});

describe('useTheme with storage blocked', () => {
  beforeEach(() => {
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new Error('blocked');
    });
  });

  it('keeps a picked theme when the device theme changes (D-018)', () => {
    expect(shown()).toBe('light');
    pick();
    expect(shown()).toBe('dark');
    changeDevice(true);
    changeDevice(false);
    expect(shown()).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });

  it('still follows the device when nothing was picked', () => {
    changeDevice(true);
    expect(shown()).toBe('dark');
    changeDevice(false);
    expect(shown()).toBe('light');
  });
});
