import { randomBytes } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  BUDGET_LIMIT_BYTES,
  extractEntryAssets,
  formatBudgetReport,
  measureFirstLoadBudget,
} from './check-budget.ts';

const tempDirs: string[] = [];

function makeTempDist(): string {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'math-toys-budget-'));
  tempDirs.push(dir);
  mkdirSync(path.join(dir, 'assets'), { recursive: true });
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) {
      rmSync(dir, { recursive: true, force: true });
    }
  }
});

describe('extractEntryAssets', () => {
  it('extracts entry scripts, stylesheets, and modulepreload assets once each', () => {
    const html = `<!doctype html>
<html lang="en">
  <head>
    <link rel="stylesheet" href="/assets/index.css" />
    <link href="/assets/vendor.js" rel="modulepreload" />
    <link rel="icon" href="/favicon.ico" />
    <link rel="stylesheet" href="https://example.com/external.css" />
    <script type="module" src="/assets/index.js"></script>
    <script type="module" src="/assets/index.js"></script>
  </head>
</html>`;

    expect(extractEntryAssets(html)).toEqual([
      'assets/index.js',
      'assets/index.css',
      'assets/vendor.js',
    ]);
  });
});

describe('measureFirstLoadBudget', () => {
  it('passes when entry JS and CSS are under 150 KB and ignores lazy chunks', () => {
    const distDir = makeTempDist();
    writeFileSync(
      path.join(distDir, 'index.html'),
      `<head>
        <link rel="stylesheet" href="/assets/index.css">
        <script type="module" src="/assets/index.js"></script>
      </head>`,
    );
    writeFileSync(path.join(distDir, 'assets', 'index.js'), 'console.log("hello");');
    writeFileSync(path.join(distDir, 'assets', 'index.css'), 'body { margin: 0; }');
    // Unreferenced lazy toy chunk larger than 150 KB should not count toward first load.
    writeFileSync(path.join(distDir, 'assets', 'fourier-chunk.js'), randomBytes(200 * 1024));

    const result = measureFirstLoadBudget(distDir);
    expect(result.withinBudget).toBe(true);
    expect(result.totalGzipBytes).toBeLessThan(BUDGET_LIMIT_BYTES);
    expect(result.assets.map((asset) => asset.assetPath)).toEqual([
      'assets/index.js',
      'assets/index.css',
    ]);
    expect(formatBudgetReport(result)).toContain('First-load budget [PASS]');
  });

  it('fails when compressed entry files are over 150 KB', () => {
    const distDir = makeTempDist();
    writeFileSync(
      path.join(distDir, 'index.html'),
      `<head>
        <link rel="stylesheet" href="/assets/index.css">
        <script type="module" src="/assets/index.js"></script>
      </head>`,
    );
    // Incompressible random bytes ensure gzip size exceeds 150 KB.
    writeFileSync(path.join(distDir, 'assets', 'index.js'), randomBytes(160 * 1024));
    writeFileSync(path.join(distDir, 'assets', 'index.css'), 'body { margin: 0; }');

    const result = measureFirstLoadBudget(distDir);
    expect(result.withinBudget).toBe(false);
    expect(result.totalGzipBytes).toBeGreaterThanOrEqual(BUDGET_LIMIT_BYTES);
    expect(formatBudgetReport(result)).toContain('First-load budget [FAIL]');
  });

  it('fails when compressed size equals the exact limit', () => {
    const distDir = makeTempDist();
    writeFileSync(
      path.join(distDir, 'index.html'),
      `<script type="module" src="/assets/index.js"></script>`,
    );
    writeFileSync(path.join(distDir, 'assets', 'index.js'), 'export const x = 1;');

    const baseline = measureFirstLoadBudget(distDir);
    const exactLimitResult = measureFirstLoadBudget(distDir, baseline.totalGzipBytes);
    expect(exactLimitResult.withinBudget).toBe(false);
  });

  it('throws when index.html is missing', () => {
    const distDir = makeTempDist();
    expect(() => measureFirstLoadBudget(distDir)).toThrow(/Build output not found/);
  });

  it('throws when a referenced entry asset is missing', () => {
    const distDir = makeTempDist();
    writeFileSync(
      path.join(distDir, 'index.html'),
      `<script type="module" src="/assets/missing.js"></script>`,
    );
    expect(() => measureFirstLoadBudget(distDir)).toThrow(/Referenced entry asset not found/);
  });
});
