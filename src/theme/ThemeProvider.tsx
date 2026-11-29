import { createContext, useContext, useMemo, type PropsWithChildren } from 'react';
import { useColorScheme } from 'react-native';

import { useSettings } from '@/stores/settings';

import { makeTheme, type ColorScheme, type Theme } from './tokens';

const ThemeContext = createContext<Theme>(makeTheme('dark'));

export function ThemeProvider({ children }: PropsWithChildren) {
  const preference = useSettings((s) => s.theme);
  const system = useColorScheme();
  const scheme: ColorScheme = preference === 'system' ? (system === 'light' ? 'light' : 'dark') : preference;
  const theme = useMemo(() => makeTheme(scheme), [scheme]);
  return <ThemeContext.Provider value={theme}>{children}</ThemeContext.Provider>;
}

export const useTheme = (): Theme => useContext(ThemeContext);
