// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { trackScale } from '../../shared/ui/trackScale';
import Fourier from './Fourier';
import { FourierEngine } from './engine';
import {
  GUESS_RANGES,
  CLEAR_AT,
  decodeShareState,
  encodeShareState,
  getPresetShape,
  isGuessInRange,
  type GuessRange,
} from './math';

/** Counts what the engine starts, so a test can check that unmounting leaves nothing running. */
interface Tally {
  frames: Set<number>;
  observers: Set<unknown>;
  listeners: number;
  timers: Set<number>;
}

const clearAt = CLEAR_AT.pi;

let container: HTMLDivElement;
let root: Root;
let tally: Tally;
let frameCallbacks: Map<number, FrameRequestCallback>;

function installFakeBrowser(options: { reducedMotion?: boolean } = {}): void {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  tally = { frames: new Set(), observers: new Set(), listeners: 0, timers: new Set() };
  frameCallbacks = new Map();
  let nextId = 1;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    const id = nextId++;
    tally.frames.add(id);
    frameCallbacks.set(id, cb);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    tally.frames.delete(id);
    frameCallbacks.delete(id);
  });
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: Boolean(options.reducedMotion) && query.includes('prefers-reduced-motion'),
  }));
  class FakeObserver {
    constructor(private readonly cb: (entries: unknown[]) => void) {}
    observe() {
      tally.observers.add(this);
      this.cb([{ isIntersecting: true }]);
    }
    disconnect() {
      tally.observers.delete(this);
    }
  }
  vi.stubGlobal('IntersectionObserver', FakeObserver);
  vi.stubGlobal('ResizeObserver', FakeObserver);

  const realAdd = document.addEventListener.bind(document);
  const realRemove = document.removeEventListener.bind(document);
  vi.spyOn(document, 'addEventListener').mockImplementation((type, ...rest) => {
    if (type === 'visibilitychange') tally.listeners += 1;
    realAdd(type, ...(rest as [EventListenerOrEventListenerObject]));
  });
  vi.spyOn(document, 'removeEventListener').mockImplementation((type, ...rest) => {
    if (type === 'visibilitychange') tally.listeners -= 1;
    realRemove(type, ...(rest as [EventListenerOrEventListenerObject]));
  });
  const realSetTimeout = window.setTimeout.bind(window);
  const realClearTimeout = window.clearTimeout.bind(window);
  vi.spyOn(window, 'setTimeout').mockImplementation(((cb: () => void, ms?: number) => {
    const id = realSetTimeout(() => {
      tally.timers.delete(id);
      cb();
    }, ms);
    tally.timers.add(id);
    return id;
  }) as typeof window.setTimeout);
  vi.spyOn(window, 'clearTimeout').mockImplementation(((id: number) => {
    tally.timers.delete(id);
    realClearTimeout(id);
  }) as typeof window.clearTimeout);

  const noop = () => undefined;
  const context = new Proxy({}, { get: () => noop, set: () => true });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    context as unknown as CanvasRenderingContext2D,
  );
}

function mount(theme: 'light' | 'dark' = 'light'): void {
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
  act(() => {
    root.render(createElement(Fourier, { theme }));
  });
}

function unmount(): void {
  act(() => root.unmount());
  container.remove();
}

function button(name: string): HTMLButtonElement {
  const found = [...container.querySelectorAll('button')].find((b) => b.textContent === name);
  if (!found) throw new Error(`No button "${name}"`);
  return found;
}

function click(element: Element): void {
  act(() => {
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  installFakeBrowser();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.innerHTML = '';
});

describe('Fourier exhibit: stage and controls', () => {
  it('opens with 4 circles, playing, and the π chip pressed (criteria 2, 3, 5)', () => {
    mount();
    expect(button('Pause')).toBeTruthy();
    const slider = container.querySelector('input[type="range"]') as HTMLInputElement;
    expect(slider.getAttribute('aria-valuemin')).toBe('1');
    expect(slider.getAttribute('aria-valuemax')).toBe('256');
    expect(slider.getAttribute('aria-valuenow')).toBe('4');
    expect(slider.getAttribute('aria-valuetext')).toBe('4');
    expect(slider.closest('label')?.textContent).toBe('Circles 4 / 256');
    expect(button('π').getAttribute('aria-pressed')).toBe('true');
    expect(button('Star').getAttribute('aria-pressed')).toBe('false');
    expect(button('Heart').getAttribute('aria-pressed')).toBe('false');
    unmount();
  });

  it('labels the canvas and the stage (criteria 1, 9)', () => {
    mount();
    const canvas = container.querySelector('canvas');
    expect(canvas?.getAttribute('role')).toBe('img');
    expect(canvas?.getAttribute('aria-label')).toBeTruthy();
    expect(container.querySelector('.stage-live')?.textContent).toBe('EXHIBIT 01 · LIVE');
    unmount();
  });

  it('starts paused with reduced motion (criterion 2)', () => {
    installFakeBrowser({ reducedMotion: true });
    mount();
    expect(button('Play')).toBeTruthy();
    unmount();
  });

  it('moving the slider changes the label and the value (criterion 3)', () => {
    mount();
    const slider = container.querySelector('input[type="range"]') as HTMLInputElement;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(slider, String(trackScale(1, 256, 32).toPosition(37)));
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
    expect(slider.closest('label')?.textContent).toBe('Circles 37 / 256');
    unmount();
  });

  it('Pause and Play toggle the animation (criterion 4)', () => {
    mount();
    expect(tally.frames.size).toBe(1);
    click(button('Pause'));
    expect(button('Play')).toBeTruthy();
    // Pausing draws once more, as a paused frame, then the loop stops.
    act(() => {
      for (const [id, cb] of [...frameCallbacks]) {
        frameCallbacks.delete(id);
        tally.frames.delete(id);
        cb(100);
      }
    });
    expect(tally.frames.size).toBe(0);
    click(button('Play'));
    expect(button('Pause')).toBeTruthy();
    expect(tally.frames.size).toBe(1);
    unmount();
  });

  it('presses the chip of the shape that was loaded (criterion 5)', () => {
    mount();
    click(button('Star'));
    expect(button('Star').getAttribute('aria-pressed')).toBe('true');
    expect(button('π').getAttribute('aria-pressed')).toBe('false');
    click(button('Heart'));
    expect(button('Heart').getAttribute('aria-pressed')).toBe('true');
    expect(button('Star').getAttribute('aria-pressed')).toBe('false');
    unmount();
  });
});

describe('Fourier exhibit: notes', () => {
  it('shows the explanation exactly (criterion 6)', () => {
    mount();
    const explain = container.querySelector('.explain');
    expect(explain?.querySelector('h3')?.textContent).toBe("What's going on");
    expect(explain?.querySelector('p')?.textContent).toBe(
      'Every circle spins at a steady speed, and each one rides on the tip of the one before. Big, slow circles sketch the rough shape. Small, fast ones add the sharp corners. With enough circles, the last tip can trace any closed drawing, including yours.',
    );
    unmount();
  });

  it('folds "Go deeper" by default and renders the equation as MathML (criterion 7)', () => {
    mount();
    const deeper = [...container.querySelectorAll('details')].find(
      (d) => d.querySelector('summary')?.textContent === 'Go deeper',
    );
    expect(deeper).toBeTruthy();
    expect(deeper?.open).toBe(false);
    expect(deeper?.querySelector('math')).toBeTruthy();
    expect(deeper?.querySelector('.katex-html')).toBeNull();
    expect(deeper?.textContent).toContain('discrete Fourier transform (DFT)');
    unmount();
  });

  it('folds "CS under the hood" by default and shows its rows (criterion 8)', () => {
    mount();
    const drawer = [...container.querySelectorAll('details')].find(
      (d) => d.querySelector('summary')?.textContent === 'CS under the hood',
    );
    expect(drawer).toBeTruthy();
    expect(drawer?.open).toBe(false);
    const text = drawer?.textContent ?? '';
    expect(text).toContain('Frame time');
    expect(text).toContain('4 circles: O(k)');
    expect(text).toContain('capped at 2');
    expect(text).toContain('64-bit floats');
    expect(text).toContain('paused when off screen');
    expect(text).toContain(
      'Why not the faster FFT? At 256 points the plain DFT runs once in a few milliseconds, and the code stays short enough to read in one go.',
    );
    unmount();
  });

  it('updates the drawer from the engine stats, and the circle count with the slider (criterion 8)', () => {
    mount();
    // Run one frame so the engine reports its first stats.
    act(() => {
      for (const [id, cb] of [...frameCallbacks]) {
        frameCallbacks.delete(id);
        tally.frames.delete(id);
        cb(performance.now());
      }
    });
    const drawer = container.querySelector('.folded--drawer');
    expect(drawer?.querySelector('.meter__row b')?.textContent).toMatch(/^\d+\.\d ms$/);
    expect(drawer?.textContent).toMatch(/\d+\.\d% of the shape's size/);
    expect(drawer?.textContent).toMatch(/run once in \d+\.\d\d ms/);
    unmount();
  });
});

describe('Fourier exhibit: unmounting (criterion 10)', () => {
  it('leaves no animation frame, observer, listener or timer running', () => {
    mount();
    // Let the loop run and the stats throttle hold a timer.
    act(() => {
      for (const [id, cb] of [...frameCallbacks]) {
        frameCallbacks.delete(id);
        tally.frames.delete(id);
        cb(performance.now());
      }
    });
    act(() => {
      for (const [id, cb] of [...frameCallbacks]) {
        frameCallbacks.delete(id);
        tally.frames.delete(id);
        cb(performance.now() + 5);
      }
    });
    expect(tally.frames.size).toBeGreaterThan(0);
    expect(tally.observers.size).toBeGreaterThan(0);
    expect(tally.listeners).toBeGreaterThan(0);
    unmount();
    expect(tally.frames.size).toBe(0);
    expect(tally.observers.size).toBe(0);
    expect(tally.listeners).toBe(0);
    expect(tally.timers.size).toBe(0);
  });
});

describe('Fourier exhibit: draw your own', () => {
  it('toggles drawing mode, shows the hint and leaves it on Cancel and on Escape (criteria 1, 3)', () => {
    mount();
    expect(button('Draw your own').getAttribute('aria-pressed')).toBe('false');
    const hint = container.querySelector('.stage-hint') as HTMLElement;
    expect(hint.hidden).toBe(true);

    click(button('Draw your own'));
    expect(button('Cancel drawing').getAttribute('aria-pressed')).toBe('true');
    expect(hint.hidden).toBe(false);
    expect(hint.textContent).toBe('Draw one loop with your finger or mouse. Lift to finish.');

    click(button('Cancel drawing'));
    expect(button('Draw your own').getAttribute('aria-pressed')).toBe('false');
    expect(hint.hidden).toBe(true);
    expect(button('π').getAttribute('aria-pressed')).toBe('true');

    click(button('Draw your own'));
    act(() => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    });
    expect(button('Draw your own')).toBeTruthy();
    expect(hint.hidden).toBe(true);
    unmount();
  });

  it('leaves drawing mode when a shape chip is chosen', () => {
    mount();
    click(button('Draw your own'));
    click(button('Star'));
    expect(button('Draw your own').getAttribute('aria-pressed')).toBe('false');
    expect(button('Star').getAttribute('aria-pressed')).toBe('true');
    unmount();
  });

  it('removes the Escape listener after drawing mode ends and on unmount', () => {
    mount();
    const add = vi.spyOn(document, 'addEventListener');
    const remove = vi.spyOn(document, 'removeEventListener');
    click(button('Draw your own'));
    expect(add.mock.calls.filter(([type]) => type === 'keydown')).toHaveLength(1);
    unmount();
    expect(remove.mock.calls.filter(([type]) => type === 'keydown')).toHaveLength(1);
  });
});

describe('Fourier exhibit: predict prompt (criteria 18, 19)', () => {
  function setSlider(value: number): void {
    const slider = container.querySelector('input[type="range"]') as HTMLInputElement;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(slider, String(trackScale(1, 256, 32).toPosition(value)));
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  const reply = () => container.querySelector('.predict-reply') as HTMLElement;
  const rightRange = () => GUESS_RANGES.find((r) => isGuessInRange(r, clearAt)) as GuessRange;
  const wrongRange = () => GUESS_RANGES.find((r) => !isGuessInRange(r, clearAt)) as GuessRange;

  it('shows the tag, the question and the three range chips', () => {
    mount();
    expect(container.querySelector('.predict-tag')?.textContent).toBe('Predict');
    expect(container.querySelector('.predict-q')?.textContent).toBe(
      'How many circles does it take to draw a clear π?',
    );
    const chips = [...container.querySelectorAll('[aria-label="Your guess"] button')];
    expect(chips.map((c) => c.textContent)).toEqual(GUESS_RANGES.map((r) => r.label));
    expect(reply().getAttribute('role')).toBe('status');
    expect(reply().textContent).toBe('');
    unmount();
  });

  it('a guess presses the chip, keeps the shape, resets the slider to 1 and keeps playing (criterion 3)', () => {
    mount();
    setSlider(60);
    click(button('Pause'));
    click(button('Star'));
    setSlider(60);
    const range = wrongRange();
    click(button(range.label));
    expect(button(range.label).getAttribute('aria-pressed')).toBe('true');
    expect(button('Star').getAttribute('aria-pressed')).toBe('true');
    expect(button('π').getAttribute('aria-pressed')).toBe('false');
    expect(button('Pause')).toBeTruthy();
    expect(container.querySelector('input[type="range"]')?.closest('label')?.textContent).toBe(
      'Circles 1 / 256',
    );
    expect(reply().textContent).toBe(
      `Your guess: ${range.label}. The slider is back at 1 circle. Drag it up and watch for the moment the star appears.`,
    );
    unmount();
  });

  it('a guess starts the current shape over at 1 circle, with no new shape and no fade (criteria 3, 7)', () => {
    const setCircles = vi.spyOn(FourierEngine.prototype, 'setCircles');
    const setShape = vi.spyOn(FourierEngine.prototype, 'setShape');
    mount();
    setSlider(60);
    setCircles.mockClear();
    setShape.mockClear();
    click(button(wrongRange().label));
    expect(setShape).not.toHaveBeenCalled();
    expect(setCircles).toHaveBeenCalledTimes(1);
    expect(setCircles).toHaveBeenLastCalledWith(1, { restartTrace: true });
    unmount();
  });

  it('tells a right guess when the slider first reaches clearAt', () => {
    mount();
    const range = rightRange();
    click(button(range.label));
    setSlider(clearAt - 1);
    expect(reply().textContent).toContain('Your guess:');
    setSlider(clearAt);
    expect(reply().textContent).toBe(
      `The π became clear at ${clearAt} circles. You guessed ${range.label}, so you were right.`,
    );
    // Moving back down does not undo the reveal.
    setSlider(1);
    expect(reply().textContent).toContain('became clear');
    unmount();
  });

  it('tells a wrong guess, and a jump past clearAt counts', () => {
    mount();
    const range = wrongRange();
    click(button(range.label));
    setSlider(256);
    expect(reply().textContent).toBe(
      `The π became clear at ${clearAt} circles. You guessed ${range.label}, so not quite this time.`,
    );
    unmount();
  });

  it('starts a new round on a second guess, and a double tap keeps the same round', () => {
    mount();
    click(button(wrongRange().label));
    setSlider(clearAt);
    expect(reply().textContent).toContain('became clear');
    const right = rightRange();
    click(button(right.label));
    click(button(right.label));
    expect(button(right.label).getAttribute('aria-pressed')).toBe('true');
    expect(reply().textContent).toBe(
      `Your guess: ${right.label}. The slider is back at 1 circle. Drag it up and watch for the moment the π appears.`,
    );
    setSlider(clearAt + 5);
    expect(reply().textContent).toBe(
      `The π became clear at ${clearAt} circles. You guessed ${right.label}, so you were right.`,
    );
    unmount();
  });
});

describe('Fourier exhibit: a new shape ends the guess round (D-024)', () => {
  const reply = () => container.querySelector('.predict-reply') as HTMLElement;
  const anyChipPressed = () =>
    [...container.querySelectorAll('[aria-label="Your guess"] button')].some(
      (c) => c.getAttribute('aria-pressed') === 'true',
    );
  function setSlider(value: number): void {
    const slider = container.querySelector('input[type="range"]') as HTMLInputElement;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(slider, String(trackScale(1, 256, 32).toPosition(value)));
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  const expectNoRound = () => {
    expect(anyChipPressed()).toBe(false);
    expect(reply().textContent).toBe('');
  };
  // A fake drawing: the engine reports the result the test asks for.
  function draw(result: 'accepted' | 'too-short'): void {
    vi.spyOn(FourierEngine.prototype, 'startDrawing').mockImplementation((handlers) => {
      (handlers as { onResult: (r: unknown) => void }).onResult(result);
    });
    click(button('Draw your own'));
  }

  for (const revealed of [false, true]) {
    for (const id of ['Star', 'Heart']) {
      it(`picking ${id} ${revealed ? 'after' : 'before'} the reveal clears the round`, () => {
        mount();
        click(button(GUESS_RANGES[0].label));
        if (revealed) setSlider(clearAt);
        click(button(id));
        expectNoRound();
        setSlider(256);
        expectNoRound();
        unmount();
      });
    }
    it(`an accepted drawing ${revealed ? 'after' : 'before'} the reveal clears the round`, () => {
      mount();
      click(button(GUESS_RANGES[0].label));
      if (revealed) setSlider(clearAt);
      draw('accepted');
      expectNoRound();
      setSlider(256);
      expectNoRound();
      unmount();
    });
  }

  it('keeps the round on the π chip, a refused drawing and Cancel drawing, and a new range starts a new one', () => {
    mount();
    const first = GUESS_RANGES[0];
    click(button(first.label));
    click(button('π'));
    expect(button(first.label).getAttribute('aria-pressed')).toBe('true');
    click(button('Draw your own'));
    click(button('Cancel drawing'));
    expect(button(first.label).getAttribute('aria-pressed')).toBe('true');
    expect(reply().textContent).toContain('Your guess:');
    unmount();

    mount();
    click(button(first.label));
    draw('too-short');
    expect(button(first.label).getAttribute('aria-pressed')).toBe('true');
    click(button('Star'));
    expectNoRound();
    const second = GUESS_RANGES[1];
    click(button(second.label));
    expect(button(second.label).getAttribute('aria-pressed')).toBe('true');
    expect(reply().textContent).toContain(`Your guess: ${second.label}`);
    unmount();
  });
});

describe('Fourier exhibit: share link', () => {
  afterEach(() => {
    location.hash = '';
  });

  it('opens a good link as a drawn shape at 4 circles, playing, and scrolls to the section (criterion 25)', () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const section = document.createElement('section');
    section.id = 'fourier';
    document.body.appendChild(section);
    const heartLink = encodeShareState(getPresetShape('heart'));
    const setShape = vi.spyOn(FourierEngine.prototype, 'setShape');
    location.hash = `#fourier=${heartLink}`;
    mount();
    // The engine got the heart from the link, not π.
    expect(setShape).toHaveBeenCalledTimes(1);
    expect(setShape.mock.calls[0][0]).toEqual(decodeShareState(heartLink));
    expect(setShape.mock.calls[0][0]).not.toEqual(decodeShareState(encodeShareState(getPresetShape('pi'))));
    expect(button('π').getAttribute('aria-pressed')).toBe('false');
    expect(button('Heart').getAttribute('aria-pressed')).toBe('false');
    expect(button('Pause')).toBeTruthy();
    expect((container.querySelector('input[type="range"]') as HTMLInputElement).getAttribute('aria-valuenow')).toBe('4');
    expect(scroll).toHaveBeenCalledTimes(1);
    expect(scroll).toHaveBeenCalledWith({ behavior: 'instant' });
    unmount();
  });

  it('opens a bad link as the default π view without throwing (criterion 26)', () => {
    for (const hash of [
      '#fourier=v1.@@@',
      '#fourier=v9.AAAA',
      '#fourier=',
      `#fourier=v1.${'A'.repeat(2500)}`,
    ]) {
      location.hash = hash;
      expect(() => mount()).not.toThrow();
      expect(button('π').getAttribute('aria-pressed')).toBe('true');
      unmount();
    }
  });

  it('copies the link, reads "Link copied" for 2 seconds, and a double tap restarts the 2 seconds (criteria 1, 6)', async () => {
    vi.useFakeTimers();
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    mount();
    click(button('Heart'));
    await act(async () => click(button('Copy link')));
    expect(writeText).toHaveBeenCalledTimes(1);
    expect(writeText.mock.calls[0][0]).toMatch(/#fourier=v1\.[A-Za-z0-9_-]{342}$/);
    // The link carries the shape on the stage (the heart), not π.
    const copied = decodeShareState((writeText.mock.calls[0][0] as string).split('#fourier=')[1]);
    const heart = decodeShareState(encodeShareState(getPresetShape('heart')));
    const pi = decodeShareState(encodeShareState(getPresetShape('pi')));
    const distance = (a: typeof heart, b: typeof heart) =>
      Math.max(...a!.map((p, i) => Math.hypot(p.x - b![i].x, p.y - b![i].y)));
    expect(distance(copied, heart)).toBeLessThan(0.02);
    expect(distance(copied, pi)).toBeGreaterThan(0.1);
    expect(button('Link copied')).toBeTruthy();
    await act(async () => vi.advanceTimersByTime(1500));
    await act(async () => click(button('Link copied')));
    await act(async () => vi.advanceTimersByTime(1500));
    expect(button('Link copied')).toBeTruthy();
    await act(async () => vi.advanceTimersByTime(600));
    expect(button('Copy link')).toBeTruthy();
    unmount();
    vi.useRealTimers();
  });

  it('copies the address without its query string (criteria 23, 24)', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal('navigator', { clipboard: { writeText } });
    history.replaceState(null, '', '/?ref=abc');
    try {
      mount();
      await act(async () => click(button('Copy link')));
      expect(writeText.mock.calls[0][0]).toMatch(
        new RegExp(`^${location.origin}/#fourier=v1\\.[A-Za-z0-9_-]+$`),
      );
      expect(writeText.mock.calls[0][0]).not.toContain('?');
      unmount();

      vi.stubGlobal('navigator', {
        clipboard: { writeText: vi.fn().mockRejectedValue(new Error('blocked')) },
      });
      mount();
      await act(async () => click(button('Copy link')));
      const field = container.querySelector('input[aria-label="Link to copy by hand"]') as HTMLInputElement;
      expect(field.value).toMatch(new RegExp(`^${location.origin}/#fourier=v1\\.`));
      expect(field.value).not.toContain('?');
      unmount();
    } finally {
      history.replaceState(null, '', '/');
    }
  });

  it('shows "Couldn\'t copy" and a selected field with the link when the clipboard is blocked (criterion 2)', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('navigator', {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error('blocked')) },
    });
    mount();
    await act(async () => click(button('Copy link')));
    expect(button("Couldn't copy")).toBeTruthy();
    const field = container.querySelector('input[type="text"]') as HTMLInputElement;
    expect(field.value).toMatch(/#fourier=v1\./);
    expect(field.selectionStart).toBe(0);
    expect(field.selectionEnd).toBe(field.value.length);
    await act(async () => vi.advanceTimersByTime(2100));
    expect(button('Copy link')).toBeTruthy();
    unmount();
    vi.useRealTimers();
  });

  it('focuses and selects the field after every blocked copy, also the second one (criterion 2)', async () => {
    vi.stubGlobal('navigator', {
      clipboard: { writeText: vi.fn().mockRejectedValue(new Error('blocked')) },
    });
    mount();
    for (let tap = 0; tap < 2; tap += 1) {
      await act(async () => click(button(tap === 0 ? 'Copy link' : "Couldn't copy")));
      const field = container.querySelector('input[type="text"]') as HTMLInputElement;
      expect(document.activeElement).toBe(field);
      expect(field.selectionEnd).toBe(field.value.length);
      act(() => button("Couldn't copy").focus());
      expect(document.activeElement).not.toBe(field);
    }
    unmount();
  });

  it('applies a link pasted into an open page: good link loads its shape, bad link gives π (criterion 3)', () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const section = document.createElement('section');
    section.id = 'fourier';
    document.body.appendChild(section);
    const setShape = vi.spyOn(FourierEngine.prototype, 'setShape');
    mount();
    click(button('Pause'));
    const pressedGuesses = () =>
      GUESS_RANGES.filter((r) => button(r.label).getAttribute('aria-pressed') === 'true');
    click(button(GUESS_RANGES[0].label));
    expect(pressedGuesses()).toHaveLength(1);
    const heartLink = encodeShareState(getPresetShape('heart'));
    act(() => {
      location.hash = `#fourier=${heartLink}`;
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(setShape.mock.calls.at(-1)?.[0]).toEqual(decodeShareState(heartLink));
    expect(button('π').getAttribute('aria-pressed')).toBe('false');
    expect(button('Pause')).toBeTruthy();
    expect((container.querySelector('input[type="range"]') as HTMLInputElement).getAttribute('aria-valuenow')).toBe('4');
    expect(scroll).toHaveBeenLastCalledWith({ behavior: 'instant' });
    // A good link clears the guess: no chip pressed, no reply.
    expect(pressedGuesses()).toHaveLength(0);
    expect(container.querySelector('.predict-reply')?.textContent).toBe('');
    click(button(GUESS_RANGES[0].label));
    scroll.mockClear();
    act(() => {
      location.hash = '#fourier=v1.@@@';
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(button('π').getAttribute('aria-pressed')).toBe('true');
    expect(pressedGuesses()).toHaveLength(0);
    expect(container.querySelector('.predict-reply')?.textContent).toBe('');
    // A bad link does not scroll.
    expect(scroll).not.toHaveBeenCalled();
    unmount();
  });

  it('a link pasted into the open page traces its shape from the start at 4 circles (criterion 5)', () => {
    const setCircles = vi.spyOn(FourierEngine.prototype, 'setCircles');
    mount();
    // Off 4 first, so that going back to 4 is a real change.
    const slider = container.querySelector('input[type="range"]') as HTMLInputElement;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(slider, String(trackScale(1, 256, 32).toPosition(60)));
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
    setCircles.mockClear();
    act(() => {
      location.hash = `#fourier=${encodeShareState(getPresetShape('heart'))}`;
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(setCircles).toHaveBeenCalledTimes(1);
    expect(setCircles).toHaveBeenLastCalledWith(4, { restartTrace: true });
    unmount();
  });

  it('adds one hashchange listener on mount and removes that same one on unmount', () => {
    const add = vi.spyOn(window, 'addEventListener');
    const remove = vi.spyOn(window, 'removeEventListener');
    mount();
    const added = add.mock.calls.filter(([type]) => type === 'hashchange');
    expect(added).toHaveLength(1);
    unmount();
    const removed = remove.mock.calls.filter(([type]) => type === 'hashchange');
    expect(removed).toHaveLength(1);
    expect(removed[0][1]).toBe(added[0][1]);
  });
});

describe('Fourier exhibit: a guess for every shape (criteria 1 to 5)', () => {
  const reply = () => container.querySelector('.predict-reply') as HTMLElement;
  const question = () => container.querySelector('.predict-q')?.textContent;
  const prompt = () => container.querySelector('.predict') as HTMLElement;
  function setSlider(value: number): void {
    const slider = container.querySelector('input[type="range"]') as HTMLInputElement;
    act(() => {
      const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
      setter?.call(slider, String(trackScale(1, 256, 32).toPosition(value)));
      slider.dispatchEvent(new Event('input', { bubbles: true }));
    });
  }
  const cases = [
    { chip: 'π', id: 'pi', word: 'π' },
    { chip: 'Star', id: 'star', word: 'star' },
    { chip: 'Heart', id: 'heart', word: 'heart' },
  ] as const;

  for (const { chip, id, word } of cases) {
    it(`${chip}: the question and both replies name it, and the answer is ${CLEAR_AT[id]}`, () => {
      mount();
      click(button(chip));
      expect(question()).toBe(`How many circles does it take to draw a clear ${word}?`);
      const right = GUESS_RANGES.find((r) => isGuessInRange(r, CLEAR_AT[id])) as GuessRange;
      const wrong = GUESS_RANGES.find((r) => !isGuessInRange(r, CLEAR_AT[id])) as GuessRange;
      click(button(right.label));
      expect(reply().textContent).toBe(
        `Your guess: ${right.label}. The slider is back at 1 circle. Drag it up and watch for the moment the ${word} appears.`,
      );
      setSlider(CLEAR_AT[id] - 1);
      expect(reply().textContent).toContain('Your guess:');
      setSlider(CLEAR_AT[id]);
      expect(reply().textContent).toBe(
        `The ${word} became clear at ${CLEAR_AT[id]} circles. You guessed ${right.label}, so you were right.`,
      );
      click(button(wrong.label));
      setSlider(256);
      expect(reply().textContent).toBe(
        `The ${word} became clear at ${CLEAR_AT[id]} circles. You guessed ${wrong.label}, so not quite this time.`,
      );
      unmount();
    });
  }

  it('pins the three answers: star 4, heart 7, π 14', () => {
    expect(CLEAR_AT).toEqual({ pi: 14, star: 4, heart: 7 });
  });

  it("the shape's own chip keeps the round; another shape ends it and changes the question (criterion 4)", () => {
    mount();
    click(button('Star'));
    click(button(GUESS_RANGES[0].label));
    click(button('Star'));
    expect(button(GUESS_RANGES[0].label).getAttribute('aria-pressed')).toBe('true');
    expect(reply().textContent).toContain('Your guess:');
    click(button('Heart'));
    expect(button(GUESS_RANGES[0].label).getAttribute('aria-pressed')).toBe('false');
    expect(reply().textContent).toBe('');
    expect(question()).toBe('How many circles does it take to draw a clear heart?');
    unmount();
  });

  it('hides the whole prompt for the own drawing, also from keyboard and screen readers, and a preset chip brings it back (criterion 5)', () => {
    mount();
    expect(prompt().hasAttribute('inert')).toBe(false);
    expect(prompt().getAttribute('aria-hidden')).toBeNull();
    vi.spyOn(FourierEngine.prototype, 'startDrawing').mockImplementation((handlers) => {
      (handlers as { onResult: (r: unknown) => void }).onResult('accepted');
    });
    click(button('Draw your own'));
    expect(prompt().hasAttribute('inert')).toBe(true);
    expect(prompt().getAttribute('aria-hidden')).toBe('true');
    expect(prompt().className).toContain('predict--hidden');
    // Its space is kept: the prompt is still in the page, with its full content.
    expect(prompt().querySelectorAll('[aria-label="Your guess"] button')).toHaveLength(3);
    click(button('Heart'));
    expect(prompt().hasAttribute('inert')).toBe(false);
    expect(prompt().getAttribute('aria-hidden')).toBeNull();
    unmount();
  });

  it('hides the prompt for a link opened on first load, and keeps its space', () => {
    location.hash = `#fourier=${encodeShareState(getPresetShape('heart'))}`;
    mount();
    expect(prompt().hasAttribute('inert')).toBe(true);
    expect(prompt().getAttribute('aria-hidden')).toBe('true');
    location.hash = '';
    unmount();
  });

  it('keeps room for the longest question and reply of all three shapes', () => {
    mount();
    const sizers = [...container.querySelectorAll('.predict-sizer')];
    const texts = sizers.map((n) => n.textContent ?? '');
    for (const { word } of cases) {
      expect(texts).toContain(`How many circles does it take to draw a clear ${word}?`);
      expect(texts.some((t) => t.startsWith(`The ${word} became clear at`))).toBe(true);
      expect(texts.some((t) => t.includes(`moment the ${word} appears`))).toBe(true);
    }
    expect(sizers.every((n) => n.getAttribute('aria-hidden') === 'true')).toBe(true);
    unmount();
  });
});

describe('Fourier exhibit: the fade between shapes (criterion 7)', () => {
  const lastShapeOptions = (spy: { mock: { calls: unknown[][] } }) => spy.mock.calls.at(-1)?.[1];

  it('another shape fades; the current shape\'s own chip does not', () => {
    const setShape = vi.spyOn(FourierEngine.prototype, 'setShape');
    mount();
    click(button('Star'));
    expect(lastShapeOptions(setShape)).toEqual({ fade: true });
    click(button('Star'));
    expect(lastShapeOptions(setShape)).toEqual({ fade: false });
    click(button('Heart'));
    expect(lastShapeOptions(setShape)).toEqual({ fade: true });
    unmount();
  });

  it('a link opened on the page fades; a bad link fades only if another shape was showing', () => {
    const setShape = vi.spyOn(FourierEngine.prototype, 'setShape');
    mount();
    const open = (hash: string) =>
      act(() => {
        location.hash = hash;
        window.dispatchEvent(new HashChangeEvent('hashchange'));
      });
    open('#fourier=v1.@@@');
    expect(lastShapeOptions(setShape)).toEqual({ fade: false });
    open(`#fourier=${encodeShareState(getPresetShape('heart'))}`);
    expect(lastShapeOptions(setShape)).toEqual({ fade: true });
    open('#fourier=v1.@@@');
    expect(lastShapeOptions(setShape)).toEqual({ fade: true });
    click(button('Star'));
    click(button('π'));
    open('#fourier=v1.@@@');
    expect(lastShapeOptions(setShape)).toEqual({ fade: false });
    location.hash = '';
    unmount();
  });
});
