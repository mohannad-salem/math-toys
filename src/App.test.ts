// @vitest-environment jsdom
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it } from 'vitest';
import playwrightConfig from '../playwright.config';
import vitestConfig from '../vitest.config';
import { App } from './App';

const repoRoot = path.resolve(import.meta.dirname, '..');

describe('Blank page and scaffold configuration', () => {
  it('renders the page frame: header, intro and footer', () => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const container = document.createElement('div');
    document.body.appendChild(container);
    const root = createRoot(container);

    act(() => {
      root.render(createElement(App));
    });

    expect(container.querySelector('header')?.textContent).toContain('Math Toys');
    expect(container.querySelector('nav a')?.textContent).toBe('01 Fourier');
    expect(container.querySelector('h1')?.textContent).toBe('Math you can poke.');
    expect(container.querySelector('footer')?.textContent).toContain('Built by Mohannad Salem');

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

  it('pins Node 26 in .nvmrc and package.json engines with only React and KaTeX runtime deps', () => {
    const nvmrc = readFileSync(path.join(repoRoot, '.nvmrc'), 'utf8').trim();
    expect(nvmrc).toBe('26');

    const pkg = JSON.parse(readFileSync(path.join(repoRoot, 'package.json'), 'utf8')) as {
      engines?: Record<string, string>;
      dependencies?: Record<string, string>;
      scripts?: Record<string, string>;
    };

    expect(pkg.engines).toEqual({ node: '>=26' });
    expect(Object.keys(pkg.dependencies ?? {}).sort()).toEqual(['katex', 'react', 'react-dom']);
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

  it('allows only the stack-table and companion devDependencies in package.json', () => {
    const pkg = JSON.parse(readFileSync(path.join(repoRoot, 'package.json'), 'utf8')) as {
      devDependencies?: Record<string, string>;
    };

    const allowedDevDependencies = [
      '@axe-core/playwright',
      '@eslint/js',
      '@fontsource-variable/archivo',
      '@fontsource/ibm-plex-mono',
      '@fontsource/public-sans',
      '@playwright/test',
      '@types/node',
      '@types/react',
      '@types/react-dom',
      '@vitejs/plugin-react',
      'eslint',
      'eslint-plugin-react-hooks',
      'eslint-plugin-react-refresh',
      'globals',
      'jsdom',
      'typescript',
      'typescript-eslint',
      'vite',
      'vitest',
    ];

    expect(Object.keys(pkg.devDependencies ?? {}).sort()).toEqual(allowedDevDependencies);
  });

  it('keeps Vitest and Playwright test discovery apart', () => {
    const vitestInclude = vitestConfig.test?.include ?? [];
    const vitestExclude = vitestConfig.test?.exclude ?? [];

    expect(vitestInclude.length).toBeGreaterThan(0);
    expect(vitestExclude.length).toBeGreaterThan(0);

    const e2eSamples = ['e2e/smoke.spec.ts', 'e2e/nested/example.spec.ts'];
    for (const file of e2eSamples) {
      expect(vitestInclude.some((pattern) => path.posix.matchesGlob(file, pattern))).toBe(false);
      expect(vitestExclude.some((pattern) => path.posix.matchesGlob(file, pattern))).toBe(true);
    }

    const unitSamples = ['src/App.test.ts', 'scripts/check-budget.test.ts'];
    for (const file of unitSamples) {
      expect(vitestInclude.some((pattern) => path.posix.matchesGlob(file, pattern))).toBe(true);
      expect(vitestExclude.some((pattern) => path.posix.matchesGlob(file, pattern))).toBe(false);
    }

    expect(playwrightConfig.testDir).toBeTruthy();
    const resolvedTestDir = path.resolve(repoRoot, playwrightConfig.testDir ?? '');
    expect(resolvedTestDir).toBe(path.join(repoRoot, 'e2e'));
    expect(path.relative(resolvedTestDir, path.join(repoRoot, 'src')).startsWith('..')).toBe(true);
    expect(path.relative(resolvedTestDir, path.join(repoRoot, 'scripts')).startsWith('..')).toBe(
      true,
    );

    const rawTestMatch = playwrightConfig.testMatch;
    const playwrightPatterns = Array.isArray(rawTestMatch)
      ? rawTestMatch
      : rawTestMatch !== undefined
        ? [rawTestMatch]
        : [];
    expect(playwrightPatterns.length).toBeGreaterThan(0);

    const matchesPlaywright = (file: string): boolean =>
      playwrightPatterns.some((pattern) =>
        pattern instanceof RegExp ? pattern.test(file) : path.posix.matchesGlob(file, pattern),
      );

    for (const file of ['App.test.ts', 'src/App.test.ts', 'scripts/check-budget.test.ts']) {
      expect(matchesPlaywright(file)).toBe(false);
    }
    expect(matchesPlaywright('smoke.spec.ts')).toBe(true);
  });

  it('has only the test job in CI and no wrangler or secrets references', () => {
    const ciYml = readFileSync(path.join(repoRoot, '.github', 'workflows', 'ci.yml'), 'utf8');
    const lines = ciYml.split(/\r?\n/);
    const jobsHeaderIndex = lines.findIndex((line) => /^jobs:\s*(?:#.*)?$/.test(line));
    expect(jobsHeaderIndex).toBeGreaterThan(-1);

    const jobNames: string[] = [];
    let jobIndent: number | null = null;
    for (let i = jobsHeaderIndex + 1; i < lines.length; i += 1) {
      const line = lines[i];
      if (/^\s*(?:#.*)?$/.test(line)) {
        continue;
      }
      if (/^\S/.test(line)) {
        break;
      }
      const indentMatch = /^( +)/.exec(line);
      if (!indentMatch) {
        break;
      }
      const indent = indentMatch[1].length;
      if (jobIndent === null) {
        jobIndent = indent;
      }
      if (indent === jobIndent) {
        const keyMatch = /^([A-Za-z0-9_-]+):\s*(?:#.*)?$/.exec(line.slice(indent));
        if (keyMatch) {
          jobNames.push(keyMatch[1]);
        }
      }
    }

    expect(jobNames).toEqual(['test']);
    expect(ciYml).not.toMatch(/wrangler/i);
    expect(ciYml).not.toContain('secrets.');
  });
});
