/** Positions along a track that is split in two halves (docs/decisions.md, D-028). */
const SPLIT_STEPS = 1000;

export interface TrackScale {
  /** The largest position of the input; its smallest is 0. */
  readonly steps: number;
  readonly toValue: (position: number) => number;
  readonly toPosition: (value: number) => number;
}

/** How a slider maps the value (what the visitor chooses) to a position on the track. */
export function trackScale(min: number, max: number, midValue?: number): TrackScale {
  if (midValue === undefined || midValue <= min || midValue >= max) {
    return { steps: max - min, toValue: (p) => min + p, toPosition: (v) => v - min };
  }
  const half = SPLIT_STEPS / 2;
  return {
    steps: SPLIT_STEPS,
    toValue: (p) =>
      p <= half
        ? min + Math.round((p / half) * (midValue - min))
        : midValue + Math.round(((p - half) / half) * (max - midValue)),
    toPosition: (v) =>
      v <= midValue
        ? Math.round(((v - min) / (midValue - min)) * half)
        : half + Math.round(((v - midValue) / (max - midValue)) * half),
  };
}
