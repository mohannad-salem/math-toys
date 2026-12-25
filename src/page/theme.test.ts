import { describe, expect, it } from 'vitest';
import { otherTheme, parseTheme, readSavedTheme, saveTheme, THEME_STORAGE_KEY } from './theme';

function fakeStorage(initial: Record<string, string> = {}) {
  const data = { ...initial };
  return {
    data,
    getItem: (key: string) => data[key] ?? null,
    setItem: (key: string, value: string) => {
      data[key] = value;
    },
  };
}

const blockedStorage = {
  getItem: () => {
    throw new Error('blocked');
  },
  setItem: () => {
    throw new Error('blocked');
  },
};

describe('theme helpers', () => {
  it('stores the choice under math-toys-theme', () => {
    expect(THEME_STORAGE_KEY).toBe('math-toys-theme');
  });

  it('accepts only light and dark', () => {
    expect(parseTheme('light')).toBe('light');
    expect(parseTheme('dark')).toBe('dark');
    for (const bad of ['', 'Dark', 'purple', null, undefined]) {
      expect(parseTheme(bad)).toBeNull();
    }
  });

  it('names the other theme', () => {
    expect(otherTheme('light')).toBe('dark');
    expect(otherTheme('dark')).toBe('light');
  });

  it('reads a saved choice, and nothing when there is none or storage is blocked', () => {
    expect(readSavedTheme(fakeStorage({ [THEME_STORAGE_KEY]: 'dark' }))).toBe('dark');
    expect(readSavedTheme(fakeStorage())).toBeNull();
    expect(readSavedTheme(fakeStorage({ [THEME_STORAGE_KEY]: 'nope' }))).toBeNull();
    expect(readSavedTheme(blockedStorage)).toBeNull();
    expect(readSavedTheme(undefined)).toBeNull();
  });

  it('saves the choice, and survives blocked storage', () => {
    const storage = fakeStorage();
    expect(saveTheme(storage, 'light')).toBe(true);
    expect(storage.data[THEME_STORAGE_KEY]).toBe('light');
    expect(saveTheme(blockedStorage, 'dark')).toBe(false);
    expect(saveTheme(undefined, 'dark')).toBe(false);
  });
});
