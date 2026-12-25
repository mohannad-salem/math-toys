import { ToyStage } from './ToyStage';
import { useToyLoader, type ToyModule } from './useToyLoader';

// A separate file, loaded after the page frame (D-011). Vite splits it into its own chunk.
const loadFourier = (): Promise<ToyModule> => import('../toys/fourier/Fourier');

export function FourierSection() {
  const { state, retry } = useToyLoader(loadFourier);
  return (
    <section className="toy" id="fourier" aria-label="Fourier epicycles">
      <div className="toy-body">
        {state.status === 'ready' ? <state.Toy /> : <ToyStage state={state} onRetry={retry} />}
      </div>
    </section>
  );
}
