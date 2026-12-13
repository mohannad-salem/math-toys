import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

export const BUDGET_LIMIT_BYTES = 150 * 1024;

export interface AssetMeasurement {
  assetPath: string;
  rawBytes: number;
  gzipBytes: number;
}

export interface BudgetResult {
  assets: AssetMeasurement[];
  totalGzipBytes: number;
  limitBytes: number;
  withinBudget: boolean;
}

function normalizeLocalAssetPath(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (
    trimmed.length === 0 ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('//') ||
    trimmed.startsWith('data:')
  ) {
    return null;
  }

  const withoutQuery = trimmed.split(/[?#]/, 1)[0] ?? '';
  const cleaned = withoutQuery.replace(/^\.?\//, '');
  if (!/\.(?:js|mjs|css)$/i.test(cleaned)) {
    return null;
  }
  return cleaned;
}

export function extractEntryAssets(html: string): string[] {
  const seen = new Set<string>();
  const assets: string[] = [];

  const add = (candidate: string | undefined) => {
    if (!candidate) return;
    const normalized = normalizeLocalAssetPath(candidate);
    if (normalized && !seen.has(normalized)) {
      seen.add(normalized);
      assets.push(normalized);
    }
  };

  for (const match of html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)) {
    add(match[1]);
  }

  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = match[0];
    const relMatch = /\brel=["']([^"']+)["']/i.exec(tag);
    const hrefMatch = /\bhref=["']([^"']+)["']/i.exec(tag);
    const rel = relMatch?.[1]?.toLowerCase() ?? '';
    const relTokens = rel.split(/\s+/);
    if (relTokens.includes('stylesheet') || relTokens.includes('modulepreload')) {
      add(hrefMatch?.[1]);
    }
  }

  return assets;
}

export function measureFirstLoadBudget(
  distDir: string,
  limitBytes: number = BUDGET_LIMIT_BYTES,
): BudgetResult {
  const indexPath = path.join(distDir, 'index.html');
  if (!existsSync(indexPath)) {
    throw new Error(`Build output not found at ${indexPath}. Run build first.`);
  }

  const html = readFileSync(indexPath, 'utf8');
  const entryAssets = extractEntryAssets(html);
  if (entryAssets.length === 0) {
    throw new Error(`No entry JS or CSS assets found in ${indexPath}.`);
  }

  const assets: AssetMeasurement[] = entryAssets.map((assetPath) => {
    const fullPath = path.join(distDir, assetPath);
    if (!existsSync(fullPath)) {
      throw new Error(`Referenced entry asset not found: ${fullPath}`);
    }
    const content = readFileSync(fullPath);
    const gzipBytes = gzipSync(content, { level: 9 }).byteLength;
    return {
      assetPath,
      rawBytes: content.byteLength,
      gzipBytes,
    };
  });

  const totalGzipBytes = assets.reduce((sum, asset) => sum + asset.gzipBytes, 0);

  return {
    assets,
    totalGzipBytes,
    limitBytes,
    withinBudget: totalGzipBytes < limitBytes,
  };
}

function formatKb(bytes: number): string {
  return `${(bytes / 1024).toFixed(2)} KB`;
}

export function formatBudgetReport(result: BudgetResult): string {
  const lines = result.assets.map(
    (asset) =>
      `  ${asset.assetPath}: ${formatKb(asset.gzipBytes)} gzip (${formatKb(asset.rawBytes)} raw)`,
  );
  const status = result.withinBudget ? 'PASS' : 'FAIL';
  lines.push(
    `First-load budget [${status}]: ${formatKb(result.totalGzipBytes)} (${result.totalGzipBytes} B) / ${formatKb(result.limitBytes)} (${result.limitBytes} B)`,
  );
  return lines.join('\n');
}

const isDirectRun =
  process.argv[1] !== undefined &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectRun) {
  const distDir = path.resolve(process.cwd(), 'dist');
  const result = measureFirstLoadBudget(distDir);
  console.log(formatBudgetReport(result));
  if (!result.withinBudget) {
    console.error(
      `First-load compressed size (${formatKb(result.totalGzipBytes)}) meets or exceeds the ${formatKb(result.limitBytes)} limit.`,
    );
    process.exitCode = 1;
  }
}
