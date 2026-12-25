import { readFileSync } from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { describe, expect, it } from 'vitest';

const html = readFileSync(path.resolve(import.meta.dirname, '../../index.html'), 'utf8');
const earlyScript = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';

function runEarlyScript(options: {
  saved?: string | null;
  deviceDark: boolean;
  blocked?: boolean;
}) {
  const attributes: Record<string, string> = {};
  const sandbox = {
    localStorage: {
      getItem: (key: string) => {
        if (options.blocked) throw new Error('blocked');
        return key === 'math-toys-theme' ? (options.saved ?? null) : null;
      },
    },
    matchMedia: (query: string) => ({
      matches: query === '(prefers-color-scheme: dark)' && options.deviceDark,
    }),
    document: {
      documentElement: {
        setAttribute: (name: string, value: string) => {
          attributes[name] = value;
        },
      },
    },
  };
  vm.runInNewContext(earlyScript, sandbox);
  return attributes['data-theme'];
}

describe('early theme script in index.html', () => {
  it('is an inline script in the head, before the app script', () => {
    expect(earlyScript).not.toBe('');
    expect(html.indexOf(earlyScript)).toBeLessThan(html.indexOf('src="/src/main.tsx"'));
    expect(html.indexOf(earlyScript)).toBeLessThan(html.indexOf('<body>'));
  });

  it('applies a saved choice over the device theme', () => {
    expect(runEarlyScript({ saved: 'light', deviceDark: true })).toBe('light');
    expect(runEarlyScript({ saved: 'dark', deviceDark: false })).toBe('dark');
  });

  it('follows the device without a saved choice, or with an invalid one', () => {
    expect(runEarlyScript({ deviceDark: true })).toBe('dark');
    expect(runEarlyScript({ deviceDark: false })).toBe('light');
    expect(runEarlyScript({ saved: 'purple', deviceDark: true })).toBe('dark');
  });

  it('follows the device when storage is blocked', () => {
    expect(runEarlyScript({ blocked: true, deviceDark: true })).toBe('dark');
  });
});
