/**
 * GM notebook: entries grouped in tabs (NPCs, plots, quests, enemies…).
 * The GM reads and writes everything; players only read shared entries (RLS).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { CompendiumKind } from '@/features/compendium/types';
import type { Json, Tables } from '@/lib/database.types';
import { unwrap, unwrapMaybe } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export type NotebookEntry = Tables<'gm_entries'>;
export interface CompendiumRef {
  kind: CompendiumKind;
  id: string;
  /** Display name, kept so the card renders before the compendium loads. */
  name?: string;
}

/** Tabs every notebook starts with (translation keys under notebook.defaultTabs). */
export const DEFAULT_TABS = ['npcs', 'plots', 'quests', 'enemies', 'places', 'items'] as const;

export const notebookKeys = {
  entries: (campaignId: string) => ['notebook', campaignId, 'entries'] as const,
  tabs: (campaignId: string) => ['notebook', campaignId, 'tabs'] as const,
};

export const refOf = (entry: Pick<NotebookEntry, 'ref'>): CompendiumRef | null => {
  const r = entry.ref as Partial<CompendiumRef> | null;
  return r && typeof r.kind === 'string' && typeof r.id === 'string' ? (r as CompendiumRef) : null;
};

export function useNotebookEntries(campaignId: string, enabled = true) {
  return useQuery({
    queryKey: notebookKeys.entries(campaignId),
    enabled: enabled && !!campaignId,
    queryFn: async () =>
      unwrap(
        await supabase
          .from('gm_entries')
          .select('*')
          .eq('campaign_id', campaignId)
          .order('pinned', { ascending: false })
          .order('updated_at', { ascending: false }),
      ),
  });
}

/** Custom tab names saved by the GM. */
export function useNotebookTabs(campaignId: string, enabled: boolean) {
  return useQuery({
    queryKey: notebookKeys.tabs(campaignId),
    enabled,
    queryFn: async () => {
      const row = unwrapMaybe(
        await supabase.from('gm_notes').select('tabs').eq('campaign_id', campaignId).maybeSingle(),
      );
      return row?.tabs ?? [];
    },
  });
}

export function useSaveNotebookTabs(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (tabs: string[]) =>
      unwrap(
        await supabase
          .from('gm_notes')
          .update({ tabs })
          .eq('campaign_id', campaignId)
          .select('tabs')
          .single(),
      ).tabs,
    onSuccess: (tabs) => qc.setQueryData(notebookKeys.tabs(campaignId), tabs),
  });
}

export interface EntryDraft {
  tab: string;
  title: string;
  body: string;
  shared: boolean;
  pinned: boolean;
  ref: CompendiumRef | null;
}

export function useSaveEntry(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, draft }: { id: string | null; draft: EntryDraft }) => {
      const values = {
        tab: draft.tab.trim().slice(0, 30),
        title: draft.title.trim().slice(0, 120),
        body: draft.body.slice(0, 20000),
        shared: draft.shared,
        pinned: draft.pinned,
        ref: (draft.ref ?? null) as Json,
      };
      return id
        ? unwrap(await supabase.from('gm_entries').update(values).eq('id', id).select('*').single())
        : unwrap(
            await supabase
              .from('gm_entries')
              .insert({ ...values, campaign_id: campaignId })
              .select('*')
              .single(),
          );
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: notebookKeys.entries(campaignId) }),
  });
}

export function useDeleteEntry(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      unwrap(await supabase.from('gm_entries').delete().eq('id', id).select('id')),
    onSuccess: () => qc.invalidateQueries({ queryKey: notebookKeys.entries(campaignId) }),
  });
}

/** Adds a compendium entry (a creature, an item…) to a campaign notebook. */
export function useAddToNotebook() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ campaignId, tab, ref }: { campaignId: string; tab: string; ref: CompendiumRef }) =>
      unwrap(
        await supabase
          .from('gm_entries')
          .insert({
            campaign_id: campaignId,
            tab: tab.slice(0, 30),
            title: (ref.name ?? ref.id).slice(0, 120),
            ref: ref as unknown as Json,
          })
          .select('*')
          .single(),
      ),
    onSuccess: (row) => qc.invalidateQueries({ queryKey: notebookKeys.entries(row.campaign_id) }),
  });
}
