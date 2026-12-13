// @vitest-environment jsdom
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import { App } from './App';

const repoRoot = path.resolve(import.meta.dirname, '..');

describe('Blank page and scaffold configuration', () => {
  it('renders an empty React root', () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(createElement(App));
    });

    expect(container.innerHTML).toBe('');

    act(() => {
      root.unmount();
    });
    container.remove();
  });

  it('configures index.html with lang="en", title "Math Toys", and #root', () => {
    const html = readFileSync(path.join(repoRoot, 'index.html'), 'utf8');
    expect(html).toMatch(/<html\s+lang="en">/);
    expect(html).toContain('<title>Math Toys</title>');
    expect(html).toContain('<div id="root"></div>');
  });

  it('pins Node 26 in .nvmrc and package.json engines with only React runtime deps', () => {
    const nvmrc = readFileSync(path.join(repoRoot, '.nvmrc'), 'utf8').trim();
    expect(nvmrc).toBe('26');

    const pkg = JSON.parse(readFileSync(path.join(repoRoot, 'package.json'), 'utf8')) as {
      engines?: Record<string, string>;
      dependencies?: Record<string, string>;
      scripts?: Record<string, string>;
    };

    expect(pkg.engines).toEqual({ node: '>=26' });
    expect(Object.keys(pkg.dependencies ?? {}).sort()).toEqual(['react', 'react-dom']);
    expect(pkg.scripts?.lint).toBeTruthy();
    expect(pkg.scripts?.typecheck).toBe('tsc --noEmit');
    expect(pkg.scripts?.test).toBe('vitest run');
    expect(pkg.scripts?.build).toBe('vite build');
    expect(pkg.scripts?.preview).toBe('vite preview');
    expect(pkg.scripts?.['check:budget']).toBeTruthy();
    expect(pkg.scripts?.['test:e2e']).toBeTruthy();
  });

  it('enables TypeScript strict mode and has no Wrangler config or .npmrc', () => {
    const tsconfig = JSON.parse(readFileSync(path.join(repoRoot, 'tsconfig.json'), 'utf8')) as {
      compilerOptions?: { strict?: boolean };
    };
    expect(tsconfig.compilerOptions?.strict).toBe(true);

    expect(existsSync(path.join(repoRoot, 'wrangler.toml'))).toBe(false);
    expect(existsSync(path.join(repoRoot, 'wrangler.json'))).toBe(false);
    expect(existsSync(path.join(repoRoot, 'wrangler.jsonc'))).toBe(false);
    expect(existsSync(path.join(repoRoot, '.npmrc'))).toBe(false);
  });
});
