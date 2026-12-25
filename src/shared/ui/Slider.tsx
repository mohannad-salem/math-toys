import type { ChangeEvent } from 'react';
import './slider.css';

export interface SliderProps {
  /** The visible label before the value, for example "Circles". */
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (value: number) => void;
}

/**
 * The browser's own range input with its label and value beside it, in mono
 * ("Circles 12 / 256"). The whole label text is the control's accessible name.
 */
export function Slider({ label, value, min, max, onChange }: SliderProps) {
  const handle = (event: ChangeEvent<HTMLInputElement>) => onChange(Number(event.target.value));
  return (
    <label className="range">
      <span>
        {label} <b>{value}</b> / {max}
      </span>
      <input type="range" min={min} max={max} step={1} value={value} onChange={handle} />
    </label>
  );
}
