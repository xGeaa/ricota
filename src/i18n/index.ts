import { getLocales } from 'expo-localization';
import { createInstance } from 'i18next';
import { initReactI18next } from 'react-i18next';

import { useSettings, type LanguagePreference } from '@/stores/settings';

import en from './locales/en.json';
import es from './locales/es.json';

export const SUPPORTED_LANGUAGES = ['es', 'en'] as const;
export type AppLanguage = (typeof SUPPORTED_LANGUAGES)[number];

export function resolveLanguage(preference: LanguagePreference): AppLanguage {
  if (preference !== 'system') return preference;
  const device = getLocales()[0]?.languageCode ?? 'es';
  return device === 'en' ? 'en' : 'es';
}

const i18n = createInstance();

i18n.use(initReactI18next).init({
  resources: { es: { translation: es }, en: { translation: en } },
  lng: resolveLanguage(useSettings.getState().language),
  fallbackLng: 'es',
  interpolation: { escapeValue: false },
  returnNull: false,
});

useSettings.subscribe((state, prev) => {
  if (state.language !== prev.language) {
    i18n.changeLanguage(resolveLanguage(state.language)).catch(() => undefined);
  }
});

export default i18n;
