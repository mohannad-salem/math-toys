import katex from 'katex';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ToyProps } from '../../page/useToyLoader';
import { Button } from '../../shared/ui/Button';
import { Chip } from '../../shared/ui/Chip';
import { CsDrawer } from '../../shared/ui/CsDrawer';
import { FoldedSection } from '../../shared/ui/FoldedSection';
import { Slider } from '../../shared/ui/Slider';
import { DEFAULT_CIRCLES, FourierEngine, type FourierStats } from './engine';
import { SAMPLE_COUNT, getPresetShape, type ShapeId } from './math';
import './fourier.css';

const SHAPE_CHIPS: readonly { id: ShapeId; label: string }[] = [
  { id: 'pi', label: 'π' },
  { id: 'star', label: 'Star' },
  { id: 'heart', label: 'Heart' },
];

const DFT_TEX = 'X_k = \\frac{1}{N}\\sum_{n=0}^{N-1} x_n\\, e^{-2\\pi i k n / N}';

const FFT_NOTE =
  'Why not the faster FFT? At 256 points the plain DFT runs once in under a millisecond, and the code stays short enough to read in one go.';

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
  const [shape, setShape] = useState<ShapeId | null>('pi');

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const engine = new FourierEngine(canvas, { circles: DEFAULT_CIRCLES, onStats: store.set });
    engine.setShape(getPresetShape('pi'));
    engine.start();
    engineRef.current = engine;
    return () => {
      engine.destroy();
      engineRef.current = null;
    };
  }, [store]);

  useEffect(() => {
    engineRef.current?.setTheme(theme);
  }, [theme]);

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
  };

  const chooseShape = (id: ShapeId) => {
    setShape(id);
    engineRef.current?.setShape(getPresetShape(id));
  };

  return (
    <>
      <div className="stage">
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
        </div>
        <div className="controls">
          <Button variant="main" onClick={togglePlaying}>
            {playing ? 'Pause' : 'Play'}
          </Button>
          <Slider label="Circles" value={k} min={1} max={SAMPLE_COUNT} onChange={changeCircles} />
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
