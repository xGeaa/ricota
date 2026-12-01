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
  /** Machine-translate compendium entries to Spanish when they open. */
  autoTranslate: boolean;
  /** App version whose release notes the user has already seen. */
  lastSeenVersion: string | null;
  setTheme: (theme: ThemePreference) => void;
  setLanguage: (language: LanguagePreference) => void;
  setHaptics: (enabled: boolean) => void;
  setReduceMotion: (enabled: boolean) => void;
  setShareRollsByDefault: (enabled: boolean) => void;
  setAutoTranslate: (enabled: boolean) => void;
  setLastSeenVersion: (version: string) => void;
}

export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      theme: 'dark',
      language: 'system',
      haptics: true,
      reduceMotion: false,
      shareRollsByDefault: true,
      autoTranslate: true,
      lastSeenVersion: null,
      setTheme: (theme) => set({ theme }),
      setLanguage: (language) => set({ language }),
      setHaptics: (haptics) => set({ haptics }),
      setReduceMotion: (reduceMotion) => set({ reduceMotion }),
      setShareRollsByDefault: (shareRollsByDefault) => set({ shareRollsByDefault }),
      setAutoTranslate: (autoTranslate) => set({ autoTranslate }),
      setLastSeenVersion: (lastSeenVersion) => set({ lastSeenVersion }),
    }),
    {
      name: 'ricota.settings',
      version: 1,
      storage: createJSONStorage(() => storage),
      partialize: ({
        theme,
        language,
        haptics,
        reduceMotion,
        shareRollsByDefault,
        autoTranslate,
        lastSeenVersion,
      }) => ({
        theme,
        language,
        haptics,
        reduceMotion,
        shareRollsByDefault,
        autoTranslate,
        lastSeenVersion,
      }),
    },
  ),
);
