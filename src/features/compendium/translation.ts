/**
 * Spanish machine translations of compendium entries. Cached rows are read
 * straight from the database; missing ones are requested from the
 * `translate` Edge Function (DeepL), which stores them for everyone.
 */
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { supabase } from '@/lib/supabase';
import { useSettings } from '@/stores/settings';

import type { CompendiumKind } from './types';

export interface EntryTranslation {
  md?: string;
  /** Creature abilities by index. */
  act?: Record<string, string>;
}

export type TranslationError = 'not_configured' | 'quota' | 'failed';

async function fetchTranslation(
  kind: CompendiumKind,
  id: string,
  request: boolean,
): Promise<EntryTranslation | null> {
  const cached = await supabase
    .from('compendium_translations')
    .select('data')
    .eq('kind', kind)
    .eq('entry_id', id)
    .eq('lang', 'es')
    .maybeSingle();
  if (cached.data) return cached.data.data as EntryTranslation;
  if (!request) return null;
  const { data, error } = await supabase.functions.invoke<EntryTranslation>('translate', {
    body: { kind, id },
  });
  if (error) {
    const status = (error as { context?: { status?: number } }).context?.status;
    throw new Error(
      status === 503 || status === 404 ? 'not_configured' : status === 429 ? 'quota' : 'failed',
    );
  }
  return data ?? null;
}

export const translationKey = (kind: CompendiumKind, id: string) => ['compendium', 'es', kind, id] as const;

/**
 * Spanish text for an entry when the app is in Spanish. `requested` asks the
 * translator for entries nobody has translated yet (automatic when the user
 * keeps "translate automatically" on).
 */
export function useEntryTranslation(kind: CompendiumKind, id: string | undefined, requested: boolean) {
  const { i18n } = useTranslation();
  const auto = useSettings((s) => s.autoTranslate);
  const spanish = (i18n.language ?? '').startsWith('es');
  const ask = requested || auto;
  return useQuery({
    queryKey: [...translationKey(kind, id ?? ''), ask],
    queryFn: () => fetchTranslation(kind, id ?? '', ask),
    enabled: spanish && !!id,
    staleTime: Infinity,
    gcTime: 30 * 60 * 1000,
    retry: false,
  });
}

export const translationError = (error: unknown): TranslationError => {
  const message = error instanceof Error ? error.message : '';
  return message === 'not_configured' || message === 'quota' ? message : 'failed';
};
