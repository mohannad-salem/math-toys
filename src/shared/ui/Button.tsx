import type { ButtonHTMLAttributes } from 'react';
import './buttons.css';

export type ButtonVariant = 'main' | 'secondary' | 'ghost';

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'className'> {
  variant?: ButtonVariant;
}

/** The page's buttons (docs/design.md, Buttons): main, secondary and ghost, at least 44 x 44 px. */
export function Button({ variant = 'secondary', type = 'button', ...rest }: ButtonProps) {
  const modifier = variant === 'secondary' ? '' : ` btn--${variant}`;
  return <button type={type} className={`btn${modifier}`} {...rest} />;
}
