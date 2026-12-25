import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(path.resolve(import.meta.dirname, 'tokens.css'), 'utf8');

function block(selector: string): Record<string, string> {
  const start = css.indexOf(`${selector} {`);
  expect(start).toBeGreaterThan(-1);
  const body = css.slice(start, css.indexOf('}', start));
  const props: Record<string, string> = {};
  for (const m of body.matchAll(/(--[\w-]+):\s*([^;]+);/g)) props[m[1]] = m[2].trim();
  return props;
}

const light = block(':root');
const dark = { ...light, ...block(":root[data-theme='dark']") };

// docs/design.md: page tokens, toy colours (colour, text, pressed fill, pressed text), canvas colours.
const expected = {
  light: {
    '--bg': '#fafaf6',
    '--surface': '#efeee7',
    '--ink': '#111111',
    '--muted': '#55554f',
    '--line': '#111111',
    '--soft-line': '#d6d5cc',
    '--success': '#1f7a3a',
    '--warning': '#8a5a00',
    '--error': '#b5301a',
    '--fourier': '#e4442a',
    '--fourier-text': '#b5301a',
    '--fourier-pressed-fill': '#e4442a',
    '--fourier-pressed-text': '#111111',
    '--matrix': '#2b50d8',
    '--matrix-text': '#2b50d8',
    '--matrix-pressed-fill': '#2b50d8',
    '--matrix-pressed-text': '#ffffff',
    '--taylor': '#e0a100',
    '--taylor-text': '#8a6200',
    '--taylor-pressed-fill': '#e0a100',
    '--taylor-pressed-text': '#111111',
    '--mandelbrot': '#00897b',
    '--mandelbrot-text': '#00756a',
    '--mandelbrot-pressed-fill': '#00756a',
    '--mandelbrot-pressed-text': '#ffffff',
    '--galton': '#e2557b',
    '--galton-text': '#b83358',
    '--galton-pressed-fill': '#e2557b',
    '--galton-pressed-text': '#111111',
    '--canvas-ghost': 'rgba(17, 17, 17, 0.22)',
    '--canvas-helper': 'rgba(17, 17, 17, 0.28)',
    '--canvas-arm': '#111111',
    '--canvas-axis': 'rgba(17, 17, 17, 0.1)',
    '--focus-ring': '#2b50d8',
  },
  dark: {
    '--bg': '#111112',
    '--surface': '#1d1d1f',
    '--ink': '#f3f2ee',
    '--muted': '#acaba4',
    '--line': '#f3f2ee',
    '--soft-line': '#34342f',
    '--success': '#6fd08c',
    '--warning': '#ffc533',
    '--error': '#ff8d75',
    '--fourier': '#ff6a4d',
    '--fourier-text': '#ff8d75',
    '--fourier-pressed-fill': '#ff6a4d',
    '--fourier-pressed-text': '#111111',
    '--matrix': '#7590ff',
    '--matrix-text': '#7590ff',
    '--matrix-pressed-fill': '#7590ff',
    '--matrix-pressed-text': '#111111',
    '--taylor': '#ffc533',
    '--taylor-text': '#ffc533',
    '--taylor-pressed-fill': '#ffc533',
    '--taylor-pressed-text': '#111111',
    '--mandelbrot': '#2fc4b2',
    '--mandelbrot-text': '#2fc4b2',
    '--mandelbrot-pressed-fill': '#2fc4b2',
    '--mandelbrot-pressed-text': '#111111',
    '--galton': '#ff7fa0',
    '--galton-text': '#ff7fa0',
    '--galton-pressed-fill': '#ff7fa0',
    '--galton-pressed-text': '#111111',
    '--canvas-ghost': 'rgba(243, 242, 238, 0.22)',
    '--canvas-helper': 'rgba(243, 242, 238, 0.28)',
    '--canvas-arm': '#f3f2ee',
    '--canvas-axis': 'rgba(243, 242, 238, 0.1)',
    '--focus-ring': '#7590ff',
  },
} as const;

describe('design tokens match docs/design.md', () => {
  it('light theme', () => {
    expect(light).toMatchObject(expected.light);
  });

  it('dark theme', () => {
    expect(dark).toMatchObject(expected.dark);
  });

  it('defines the three font stacks', () => {
    expect(light['--font-head']).toContain('Archivo');
    expect(light['--font-body']).toContain('Public Sans');
    expect(light['--font-mono']).toContain('IBM Plex Mono');
  });
});
