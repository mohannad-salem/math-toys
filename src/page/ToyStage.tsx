import { Button } from '../shared/ui/Button';
import type { ToyLoad } from './useToyLoader';

/**
 * What a toy's stage shows until its code has loaded (D-019): "Loading the exhibit…" with no
 * controls, or the failed message with a main Try again button.
 */
export function ToyStage({
  state,
  onRetry,
}: {
  state: Exclude<ToyLoad, { status: 'ready' }>;
  onRetry: () => void;
}) {
  return (
    <div className="stage">
      <div className="stage-box stage-box--message">
        {state.status === 'loading' ? (
          <p role="status">Loading the exhibit…</p>
        ) : (
          <>
            <p role="alert">
              This exhibit didn&apos;t load. Check your connection, then try again.
            </p>
            <Button variant="main" onClick={onRetry}>
              Try again
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
