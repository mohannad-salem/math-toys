import type { ReactNode } from 'react';
import './folded.css';

export interface FoldedSectionProps {
  title: string;
  /** Adds the drawer look: `surface` background and a 3 px rule (the "CS under the hood" section). */
  drawer?: boolean;
  children: ReactNode;
}

/** A folded section (docs/design.md): native `details`, closed by default, "+" closed and "–" open. */
export function FoldedSection({ title, drawer = false, children }: FoldedSectionProps) {
  return (
    <details className={drawer ? 'folded folded--drawer' : 'folded'}>
      <summary>{title}</summary>
      {children}
    </details>
  );
}
