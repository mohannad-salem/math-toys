import type { ButtonHTMLAttributes } from 'react';
import './chips.css';

export interface ChipProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className' | 'aria-pressed'> {
  pressed: boolean;
  /** Keeps the label's own case, for symbols such as π that uppercase would turn into Π. */
  keepCase?: boolean;
}

/**
 * A choice chip (docs/design.md, Buttons): like a secondary button; when pressed it uses the
 * toy's pressed fill and text (`--toy-pressed-fill`, `--toy-pressed-text`).
 */
export function Chip({ pressed, keepCase = false, type = 'button', ...rest }: ChipProps) {
  const className = keepCase ? 'chip chip--keep-case' : 'chip';
  return <button type={type} className={className} aria-pressed={pressed} {...rest} />;
}
