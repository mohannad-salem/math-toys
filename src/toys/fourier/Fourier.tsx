import katex from 'katex';
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ToyProps } from '../../page/useToyLoader';
import { Button } from '../../shared/ui/Button';
import { Chip } from '../../shared/ui/Chip';
import { CsDrawer } from '../../shared/ui/CsDrawer';
import { FoldedSection } from '../../shared/ui/FoldedSection';
import { Slider } from '../../shared/ui/Slider';
import { DEFAULT_CIRCLES, FourierEngine, type DrawingResult, type FourierStats } from './engine';
import {
  SAMPLE_COUNT,
  CLEAR_AT,
  decodeShareState,
  encodeShareState,
  getPresetShape,
  type GuessRange,
  type ShapeId,
} from './math';
import { Predict, type PredictRound } from './Predict';
import './fourier.css';

const SHAPE_CHIPS: readonly { id: ShapeId; label: string }[] = [
  { id: 'pi', label: 'π' },
  { id: 'star', label: 'Star' },
  { id: 'heart', label: 'Heart' },
];

/** The slider's track: its first half covers 1 to this many circles (D-028). */
const SLIDER_MID = 32;
const HASH_PREFIX = '#fourier=';
const COPY_LABEL_MS = 2000;

type CopyStatus = 'idle' | 'copied' | 'failed';

const COPY_LABELS: Record<CopyStatus, string> = {
  idle: 'Copy link',
  copied: 'Link copied',
  failed: "Couldn't copy",
};

// No animation on navigation (docs/design.md, Motion): jump straight to the section.
function jumpToSection(): void {
  document.getElementById('fourier')?.scrollIntoView?.({ behavior: 'instant' });
}

const DRAW_HINT = 'Draw one loop with your finger or mouse. Lift to finish.';
const TOO_SHORT_HINT = 'Too short to trace. Draw a bigger loop.';

const DFT_TEX = 'X_k = \\frac{1}{N}\\sum_{n=0}^{N-1} x_n\\, e^{-2\\pi i k n / N}';

const FFT_NOTE =
  'Why not the faster FFT? At 256 points the plain DFT runs once in a few milliseconds, and the code stays short enough to read in one go.';

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Holds the engine's latest stats outside React state, so only the drawer re-renders, and only
 * when the engine reports (at most 4 times a second, D-011).
 */
class StatsStore {
  private value: FourierStats | null = null;
  private readonly listeners = new Set<() => void>();

  set = (stats: FourierStats): void => {
    this.value = stats;
    this.listeners.forEach((listener) => listener());
  };

  get = (): FourierStats | null => this.value;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
}

function Equation() {
  const html = useMemo(
    () => katex.renderToString(DFT_TEX, { output: 'mathml', displayMode: true, throwOnError: false }),
    [],
  );
  return <div className="eq" dangerouslySetInnerHTML={{ __html: html }} />;
}

function FourierDrawer({ store, k }: { store: StatsStore; k: number }) {
  const stats = useSyncExternalStore(store.subscribe, store.get);
  return (
    <CsDrawer
      frameMs={stats ? stats.frameMs : null}
      frameNote={<>now {stats ? (stats.fps > 0 ? `${Math.round(stats.fps)} fps` : 'paused') : '–'}</>}
      rows={[
        {
          label: 'Gap',
          value: stats ? `${(stats.gap * 100).toFixed(1)}% of the shape's size` : '–',
        },
        {
          label: 'Transform',
          value: `DFT, N = ${SAMPLE_COUNT}: O(N²), ${(SAMPLE_COUNT * SAMPLE_COUNT).toLocaleString('en-US')} steps, run once in ${
            stats ? `${stats.dftMs.toFixed(2)} ms` : '–'
          }`,
        },
        { label: 'Each frame', value: `${k} circles: O(k)` },
        { label: 'Pixel ratio', value: `${stats ? stats.pixelRatio : '–'}, capped at 2` },
        { label: 'Numbers', value: '64-bit floats' },
        { label: 'Off screen', value: 'paused when off screen' },
      ]}
      why={FFT_NOTE}
    />
  );
}

/**
 * The Fourier exhibit: the stage, the controls and the notes. React never draws on the canvas and
 * never keeps per-frame values in state (D-011); the engine owns the canvas and the loop.
 */
export default function Fourier({ theme }: ToyProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<FourierEngine | null>(null);
  const [store] = useState(() => new StatsStore());
  const [playing, setPlaying] = useState(() => !prefersReducedMotion());
  const [k, setK] = useState(DEFAULT_CIRCLES);
  // The page address is read here, in the page code; the reader in math.ts stays pure (D-014).
  // A bad link gives null and leaves the default π view.
  const [linked] = useState(() =>
    location.hash.startsWith(HASH_PREFIX)
      ? decodeShareState(location.hash.slice(HASH_PREFIX.length))
      : null,
  );
  const [shape, setShape] = useState<ShapeId | null>(linked ? null : 'pi');
  const [round, setRound] = useState<PredictRound | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>('idle');
  // Set only when the clipboard is blocked: the link is shown so the visitor can copy it by hand.
  const [manualLink, setManualLink] = useState<string | null>(null);
  const copyTimer = useRef<number | null>(null);
  const manualRef = useRef<HTMLInputElement>(null);
  // Counts blocked copies, so the field is focused and selected after every one of them.
  const [blockedTaps, setBlockedTaps] = useState(0);
  const drawing = hint !== null;
  // The hashchange listener is added once, so it reads the shape on the stage through a ref.
  const shapeRef = useRef<ShapeId | null>(shape);
  useEffect(() => {
    shapeRef.current = shape;
  }, [shape]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new FourierEngine(canvas, { circles: DEFAULT_CIRCLES, onStats: store.set });
    engine.setShape(linked ?? getPresetShape('pi'));
    engine.start();
    engineRef.current = engine;
    if (linked) {
      jumpToSection();
    }
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [store, linked]);

  useEffect(() => {
    return () => {
      if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    };
  }, []);

  useEffect(() => {
    if (blockedTaps > 0) {
      manualRef.current?.focus();
      manualRef.current?.select();
    }
  }, [blockedTaps]);

  // A link pasted into the address bar of an open page changes only the hash: apply it like a
  // first load. A good link loads its shape; a bad one gives the default π view.
  useEffect(() => {
    const onHashChange = () => {
      const engine = engineRef.current;
      if (!engine || !location.hash.startsWith(HASH_PREFIX)) return;
      const points = decodeShareState(location.hash.slice(HASH_PREFIX.length));
      engine.cancelDrawing();
      setHint(null);
      setManualLink(null);
      setRound(null);
      // A good link always replaces what is showing, so it fades. A bad link gives the default
      // view and fades only when another shape was showing (D-026).
      const fade = points !== null || shapeRef.current !== 'pi';
      setShape(points ? null : 'pi');
      engine.setShape(points ?? getPresetShape('pi'), { fade });
      setK(DEFAULT_CIRCLES);
      engine.setCircles(DEFAULT_CIRCLES, { restartTrace: true });
      const play = !prefersReducedMotion();
      if (play) engine.play();
      else engine.pause();
      setPlaying(play);
      // Only a good link scrolls; a bad one must look like a normal first load.
      if (points) jumpToSection();
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    engineRef.current?.setTheme(theme);
  }, [theme]);

  const stopDrawing = useCallback(() => {
    engineRef.current?.cancelDrawing();
    setHint(null);
  }, []);

  useEffect(() => {
    if (!drawing) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') stopDrawing();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [drawing, stopDrawing]);

  const toggleDrawing = () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (drawing) {
      stopDrawing();
      return;
    }
    setHint(DRAW_HINT);
    engine.startDrawing({
      // A new stroke clears the hint, so it does not cover the drawing.
      onStroke: () => setHint(''),
      onResult: (result: DrawingResult) => {
        if (result === 'too-short') {
          setHint(TOO_SHORT_HINT);
          return;
        }
        setHint(null);
        setManualLink(null);
        setRound(null);
        setShape(null);
        setPlaying(true);
      },
    });
  };

  const togglePlaying = () => {
    const engine = engineRef.current;
    if (!engine) return;
    if (playing) engine.pause();
    else engine.play();
    setPlaying(!playing);
  };

  const changeCircles = (next: number) => {
    setK(next);
    engineRef.current?.setCircles(next);
    // The first time the slider reaches the clear point after a guess, the reply reveals it.
    setRound((current) =>
      current && !current.revealed && shape !== null && next >= CLEAR_AT[shape]
        ? { ...current, revealed: true }
        : current,
    );
  };

  const copyLink = async () => {
    const engine = engineRef.current;
    if (!engine) return;
    const link = `${location.origin}${location.pathname}${HASH_PREFIX}${encodeShareState(engine.getShape())}`;
    let copied = false;
    try {
      await navigator.clipboard.writeText(link);
      copied = true;
    } catch {
      // No clipboard, or it was blocked: show the link instead.
    }
    setManualLink(copied ? null : link);
    if (!copied) setBlockedTaps((n) => n + 1);
    setCopyStatus(copied ? 'copied' : 'failed');
    // A second tap restarts the 2 seconds, so the label never flips back early.
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => {
      copyTimer.current = null;
      setCopyStatus('idle');
    }, COPY_LABEL_MS);
  };

  const guess = (range: GuessRange) => {
    const engine = engineRef.current;
    if (!engine) return;
    stopDrawing();
    setManualLink(null);
    // A guess keeps the current shape and only starts its trace again (D-025).
    setK(1);
    engine.setCircles(1, { restartTrace: true });
    engine.play();
    setPlaying(true);
    setRound({ guess: range, revealed: false });
  };

  const chooseShape = (id: ShapeId) => {
    stopDrawing();
    setManualLink(null);
    // Another shape ends the round and fades in; the shape's own chip keeps the round and loads
    // it again with no fade (D-024, D-025, D-026).
    const another = id !== shape;
    if (another) setRound(null);
    setShape(id);
    engineRef.current?.setShape(getPresetShape(id), { fade: another });
  };

  return (
    <>
      <div className="stage">
        <Predict shape={shape} round={round} onGuess={guess} />
        <div className="stage-box">
          <canvas
            ref={canvasRef}
            className="stage-canvas"
            role="img"
            aria-label="Spinning circles tracing the shape"
          />
          <span className="stage-live" aria-hidden="true">
            EXHIBIT 01 · LIVE
          </span>
          <p className="stage-hint" role="status" hidden={!hint}>
            {hint}
          </p>
        </div>
        <div className="controls">
          <Button variant="main" onClick={togglePlaying}>
            {playing ? 'Pause' : 'Play'}
          </Button>
          <Slider
            label="Circles"
            value={k}
            min={1}
            max={SAMPLE_COUNT}
            midValue={SLIDER_MID}
            onChange={changeCircles}
          />
          <div className="shapes" role="group" aria-label="Shape">
            {SHAPE_CHIPS.map((chip) => (
              <Chip
                key={chip.id}
                pressed={shape === chip.id}
                keepCase={chip.id === 'pi'}
                onClick={() => chooseShape(chip.id)}
              >
                {chip.label}
              </Chip>
            ))}
          </div>
          <Button aria-pressed={drawing} onClick={toggleDrawing}>
            {drawing ? 'Cancel drawing' : 'Draw your own'}
          </Button>
          <Button variant="ghost" onClick={() => void copyLink()}>{COPY_LABELS[copyStatus]}</Button>
          {manualLink !== null && (
            <input
              ref={manualRef}
              className="share-field"
              type="text"
              readOnly
              value={manualLink}
              aria-label="Link to copy by hand"
              onFocus={(event) => event.currentTarget.select()}
            />
          )}
        </div>
      </div>

      <div className="notes">
        <div className="explain">
          <h3>What&apos;s going on</h3>
          <p>
            Every circle spins at a steady speed, and each one rides on the tip of the one before. Big,
            slow circles sketch the rough shape. Small, fast ones add the sharp corners. With enough
            circles, the last tip can trace any closed drawing, including yours.
          </p>
        </div>
        <FoldedSection title="Go deeper">
          <p>
            Your drawing becomes 256 points, and each point is read as a complex number{' '}
            <i>x</i> + <i>iy</i>. The discrete Fourier transform (DFT) turns those points into 256
            circles:
          </p>
          <Equation />
          <p>
            The length of X<sub>k</sub> is the circle&apos;s radius, its angle is where the circle
            starts, and k is how many turns it makes per loop. The circles are sorted biggest first,
            which is why a handful already looks close.
          </p>
        </FoldedSection>
        <FourierDrawer store={store} k={k} />
      </div>
    </>
  );
}
