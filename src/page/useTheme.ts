import { useCallback, useEffect, useRef, useState } from 'react';
import {
  deviceTheme,
  getStorage,
  otherTheme,
  parseTheme,
  readSavedTheme,
  saveTheme,
  type Theme,
} from './theme';

function currentTheme(): Theme {
  // The early script in index.html has already set data-theme before the first paint.
  return parseTheme(document.documentElement.dataset.theme) ?? deviceTheme();
}

/** The page theme. It follows the device until the visitor uses the switch; then their choice is kept (D-018). */
export function useTheme(): { theme: Theme; toggle: () => void } {
  const [theme, setTheme] = useState<Theme>(currentTheme);
  // A pick stays for the visit even when storage is blocked and nothing was saved.
  const picked = useRef(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  useEffect(() => {
    if (typeof matchMedia !== 'function') return;
    const query = matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if (!picked.current && readSavedTheme(getStorage()) === null) setTheme(deviceTheme());
    };
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  const toggle = useCallback(() => {
    const next = otherTheme(theme);
    picked.current = true;
    saveTheme(getStorage(), next);
    setTheme(next);
  }, [theme]);

  return { theme, toggle };
}
