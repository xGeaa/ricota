/**
 * Session diary: one recap per session, written by the GM and read by the
 * whole table (RLS on session_logs).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import type { Tables } from '@/lib/database.types';
import { unwrap } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export type SessionLog = Tables<'session_logs'>;
export interface SessionDraft {
  id?: string;
  session_no: number;
  played_on: string;
  title: string;
  body: string;
}

export const diaryKey = (campaignId: string) => ['diary', campaignId] as const;

export function useSessionLogs(campaignId: string) {
  return useQuery({
    queryKey: diaryKey(campaignId),
    enabled: !!campaignId,
    queryFn: async () =>
      unwrap(
        await supabase
          .from('session_logs')
          .select('*')
          .eq('campaign_id', campaignId)
          .order('session_no', { ascending: false })
          .order('played_on', { ascending: false }),
      ),
  });
}

export function useSaveSession(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...fields }: SessionDraft) =>
      unwrap(
        id
          ? await supabase.from('session_logs').update(fields).eq('id', id).select('*').single()
          : await supabase
              .from('session_logs')
              .insert({ ...fields, campaign_id: campaignId })
              .select('*')
              .single(),
      ),
    onSuccess: () => qc.invalidateQueries({ queryKey: diaryKey(campaignId) }),
  });
}

export function useDeleteSession(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => unwrap(await supabase.from('session_logs').delete().eq('id', id)),
    onSuccess: () => qc.invalidateQueries({ queryKey: diaryKey(campaignId) }),
  });
}

/** Local date as YYYY-MM-DD (what a date column expects). */
export const today = (d = new Date()): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const isIsoDate = (s: string): boolean =>
  /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(new Date(`${s}T12:00:00`).getTime());
