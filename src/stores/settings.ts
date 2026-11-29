import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { storage } from '@/lib/storage';

export type ThemePreference = 'dark' | 'light' | 'system';
export type LanguagePreference = 'es' | 'en' | 'system';

interface SettingsState {
  theme: ThemePreference;
  language: LanguagePreference;
  haptics: boolean;
  reduceMotion: boolean;
  shareRollsByDefault: boolean;
  setTheme: (theme: ThemePreference) => void;
  setLanguage: (language: LanguagePreference) => void;
  setHaptics: (enabled: boolean) => void;
  setReduceMotion: (enabled: boolean) => void;
  setShareRollsByDefault: (enabled: boolean) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'dark',
      language: 'system',
      haptics: true,
      reduceMotion: false,
      shareRollsByDefault: true,
      setTheme: (theme) => set({ theme }),
      setLanguage: (language) => set({ language }),
      setHaptics: (haptics) => set({ haptics }),
      setReduceMotion: (reduceMotion) => set({ reduceMotion }),
      setShareRollsByDefault: (shareRollsByDefault) => set({ shareRollsByDefault }),
    }),
    {
      name: 'ricota.settings',
      version: 1,
      storage: createJSONStorage(() => storage),
      partialize: ({ theme, language, haptics, reduceMotion, shareRollsByDefault }) => ({
        theme,
        language,
        haptics,
        reduceMotion,
        shareRollsByDefault,
      }),
    },
  ),
);
