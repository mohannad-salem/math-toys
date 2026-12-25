import type { Theme } from './theme';
import { ToyStage } from './ToyStage';
import { useToyLoader, type ToyModule } from './useToyLoader';

// A separate file, loaded after the page frame (D-011). Vite splits it into its own chunk.
const loadFourier = (): Promise<ToyModule> => import('../toys/fourier/Fourier');

export function FourierSection({ theme }: { theme: Theme }) {
  const { state, retry } = useToyLoader(loadFourier);
  return (
    <section className="toy toy--fourier" id="fourier" aria-label="Fourier epicycles">
      <div className="toy-head">
        <span className="toy-num" aria-hidden="true">
          01
        </span>
        <h2>Fourier epicycles</h2>
        <p className="toy-label">
          <b>Joseph Fourier, 1807.</b> Circles riding on circles can draw anything, even your
          doodle.
        </p>
      </div>
      <div className="toy-body">
        {state.status === 'ready' ? (
          <state.Toy theme={theme} />
        ) : (
          <ToyStage state={state} onRetry={retry} />
        )}
      </div>
    </section>
  );
}
