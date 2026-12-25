import type { ReactNode } from 'react';
import { FoldedSection } from './FoldedSection';
import './csdrawer.css';

/** The frame budget at 60 fps, in ms. */
export const FRAME_BUDGET_MS = 1000 / 60;

export interface CsRow {
  label: string;
  value: ReactNode;
}

export interface CsDrawerProps {
  /** Time to draw one frame in ms, or null before the first stats arrive. */
  frameMs: number | null;
  /** A short line under the bar, for example the frame rate. */
  frameNote: ReactNode;
  rows: readonly CsRow[];
  /** The closing "why" line. */
  why: string;
}

/**
 * The "CS under the hood" drawer (docs/design.md): a live frame-time readout with a bar against the
 * 16.7 ms budget, then label and value rows, ending with one short "why" line.
 */
export function CsDrawer({ frameMs, frameNote, rows, why }: CsDrawerProps) {
  const share = frameMs === null ? 0 : Math.min(1, Math.max(0, frameMs / FRAME_BUDGET_MS));
  return (
    <FoldedSection title="CS under the hood" drawer>
      <div className="meter">
        <div className="meter__row">
          <span>Frame time</span>
          <b>{frameMs === null ? '–' : `${frameMs.toFixed(1)} ms`}</b>
        </div>
        <div className="meter__bar" aria-hidden="true">
          <i style={{ width: `${(share * 100).toFixed(1)}%` }} />
        </div>
        <small>of a 16.7 ms budget (60 fps) · {frameNote}</small>
      </div>
      <dl className="cs-rows">
        {rows.map((row) => (
          <div key={row.label}>
            <dt>{row.label}</dt>
            <dd>{row.value}</dd>
          </div>
        ))}
      </dl>
      <p className="cs-why">{why}</p>
    </FoldedSection>
  );
}
