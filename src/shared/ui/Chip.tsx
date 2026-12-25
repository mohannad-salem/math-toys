import type { ButtonHTMLAttributes } from 'react';
import './chips.css';

export interface ChipProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'aria-pressed'> {
  pressed: boolean;
}

/**
 * A choice chip (docs/design.md, Buttons): like a secondary button; when pressed it uses the
 * toy's pressed fill and text (`--toy-pressed-fill`, `--toy-pressed-text`).
 */
export function Chip({ pressed, type = 'button', ...rest }: ChipProps) {
  return <button type={type} className="chip" aria-pressed={pressed} {...rest} />;
}
