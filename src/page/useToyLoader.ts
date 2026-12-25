import { useCallback, useEffect, useState, type ComponentType } from 'react';
import type { Theme } from './theme';

/** What the page gives every toy. The toy's engine follows the page theme. */
export interface ToyProps {
  theme: Theme;
}

export type ToyModule = { default: ComponentType<ToyProps> };

export type ToyLoad =
  | { status: 'loading' }
  | { status: 'ready'; Toy: ComponentType<ToyProps> }
  | { status: 'failed' };

/**
 * Loads a toy's code as its own file, after the page frame (D-011). Every toy shares these
 * three states (D-019). `retry` starts the load again after a failure.
 */
export function useToyLoader(load: () => Promise<ToyModule>): {
  state: ToyLoad;
  retry: () => void;
} {
  const [state, setState] = useState<ToyLoad>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    load().then(
      (module) => {
        if (!cancelled) setState({ status: 'ready', Toy: module.default });
      },
      () => {
        if (!cancelled) setState({ status: 'failed' });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [load, attempt]);

  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((n) => n + 1);
  }, []);

  return { state, retry };
}
