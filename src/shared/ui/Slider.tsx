import { useState } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import { trackScale } from './trackScale';
import './slider.css';

export interface SliderProps {
  /** The visible label before the value, for example "Circles". */
  label: string;
  value: number;
  min: number;
  max: number;
  /**
   * Gives small numbers more room: the first half of the track covers min to this value, and the
   * second half covers the rest, up to max. Without it the track is evenly spaced.
   */
  midValue?: number;
  onChange: (value: number) => void;
}

/**
 * The browser's own range input with its label and value beside it, in mono
 * ("Circles 12 / 256"). The whole label text is the control's accessible name. The value has a
 * fixed width, so the input never moves while it is dragged.
 */
export function Slider({ label, value, min, max, midValue, onChange }: SliderProps) {
  const scale = trackScale(min, max, midValue);
  // The input's own value is a position on the track. While the pointer drags, the position it
  // reports is kept, so the thumb stays under the pointer instead of snapping to a whole number.
  const [dragged, setDragged] = useState(() => scale.toPosition(value));
  const position = scale.toValue(dragged) === value ? dragged : scale.toPosition(value);

  const handle = (event: ChangeEvent<HTMLInputElement>) => {
    const next = Number(event.target.value);
    setDragged(next);
    const chosen = scale.toValue(next);
    if (chosen !== value) onChange(chosen);
  };

  // On a track that is not evenly spaced, a native key press would move by a step of the track,
  // not by one circle, so the keys are handled here.
  const keyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (scale.steps === max - min) return;
    const target =
      event.key === 'ArrowRight' || event.key === 'ArrowUp'
        ? value + 1
        : event.key === 'ArrowLeft' || event.key === 'ArrowDown'
          ? value - 1
          : event.key === 'Home'
            ? min
            : event.key === 'End'
              ? max
              : null;
    if (target === null) return;
    event.preventDefault();
    const chosen = Math.min(max, Math.max(min, target));
    if (chosen !== value) onChange(chosen);
  };

  return (
    <label className="range">
      <span className="range-label">
        {label}{' '}
        <b className="range-value" style={{ width: `${String(max).length * 0.7}em` }}>
          {value}
        </b>{' '}
        / {max}
      </span>
      <input
        type="range"
        min={0}
        max={scale.steps}
        step={1}
        value={position}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={value}
        aria-valuetext={String(value)}
        onChange={handle}
        onKeyDown={keyDown}
      />
    </label>
  );
}
