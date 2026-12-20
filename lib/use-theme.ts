'use client';

import { useEffect } from 'react';
import { preference } from './preference';

export type ThemeChoice = 'system' | 'light' | 'dark';
export const THEME_STORAGE_KEY = 'challan-jaanch:theme';

export const useThemeChoice = preference<ThemeChoice>(
  THEME_STORAGE_KEY,
  'system',
  (value): value is ThemeChoice => value === 'system' || value === 'light' || value === 'dark',
);

export function useTheme() {
  const [theme, setTheme] = useThemeChoice();
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'system') delete root.dataset.theme;
    else root.dataset.theme = theme;
  }, [theme]);

  return [theme, setTheme] as const;
}
