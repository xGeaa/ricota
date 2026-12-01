import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { campaignKeys, type EventLogEntry } from '@/features/campaigns/api';
import { characterKeys, isCharacterMutating, putCharacter } from '@/features/characters/api';
import { diaryKey } from '@/features/diary/api';
import { notebookKeys } from '@/features/notebook/api';
import type { Tables } from '@/lib/database.types';
import type { CharacterRow } from '@/rules/character';
import { useFlashes } from '@/stores/flash';

import { useRealtimeChannel } from './useRealtimeChannel';

interface Options {
  campaignId: string;
  isGm: boolean;
  characterIds: string[];
  enabled?: boolean;
}

/**
 * One channel per open campaign. Character rows are merged straight into the
 * cache (skipping rows with our own mutations in flight to avoid flicker);
 * structural tables just invalidate the affected queries.
 */
export function useCampaignRealtime({ campaignId, isGm, characterIds, enabled = true }: Options) {
  const qc = useQueryClient();
  const bump = useFlashes((s) => s.bump);
  const ids = [...characterIds].sort();

  const reconcile = useCallback(() => {
    qc.invalidateQueries({ queryKey: campaignKeys.detail(campaignId) });
    qc.invalidateQueries({ queryKey: campaignKeys.members(campaignId) });
    qc.invalidateQueries({ queryKey: notebookKeys.entries(campaignId) });
    qc.invalidateQueries({ queryKey: diaryKey(campaignId) });
    qc.invalidateQueries({ queryKey: campaignKeys.rolls(campaignId) });
    if (isGm) qc.invalidateQueries({ queryKey: campaignKeys.log(campaignId) });
  }, [qc, campaignId, isGm]);

  return useRealtimeChannel({
    name: `campaign:${campaignId}`,
    enabled: enabled && !!campaignId,
    deps: [isGm, ids.join(',')],
    reconcile,
    configure: (channel) => {
      const byCampaign = `campaign_id=eq.${campaignId}`;
      let ch = channel
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'campaign_members', filter: byCampaign },
          () => {
            qc.invalidateQueries({ queryKey: campaignKeys.members(campaignId) });
            qc.invalidateQueries({ queryKey: ['campaigns'] });
            qc.invalidateQueries({ queryKey: characterKeys.all });
          },
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'campaigns', filter: `id=eq.${campaignId}` },
          (payload) => {
            if (payload.eventType === 'UPDATE')
              qc.setQueryData(campaignKeys.detail(campaignId), payload.new as Tables<'campaigns'>);
            else qc.invalidateQueries({ queryKey: ['campaigns'] });
          },
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'gm_entries', filter: byCampaign },
          () => qc.invalidateQueries({ queryKey: notebookKeys.entries(campaignId) }),
        )
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'session_logs', filter: byCampaign },
          () => qc.invalidateQueries({ queryKey: diaryKey(campaignId) }),
        )
        .on(
          'postgres_changes',
          { event: 'INSERT', schema: 'public', table: 'dice_rolls', filter: byCampaign },
          () => {
            qc.invalidateQueries({ queryKey: campaignKeys.rolls(campaignId) });
          },
        );

      if (ids.length > 0) {
        ch = ch.on(
          'postgres_changes',
          { event: 'UPDATE', schema: 'public', table: 'characters', filter: `id=in.(${ids.join(',')})` },
          (payload) => {
            const row = payload.new as CharacterRow;
            if (!row?.id) return;
            if (isCharacterMutating(qc, row.id)) return;
            putCharacter(qc, row);
            bump(row.id);
          },
        );
      }

      if (isGm) {
        ch = ch
          .on(
            'postgres_changes',
            { event: 'UPDATE', schema: 'public', table: 'gm_notes', filter: byCampaign },
            () => qc.invalidateQueries({ queryKey: notebookKeys.tabs(campaignId) }),
          )
          .on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'event_log', filter: byCampaign },
            (payload) => {
              const entry = payload.new as EventLogEntry;
              qc.setQueryData<EventLogEntry[]>(campaignKeys.log(campaignId), (list) =>
                list ? [entry, ...list.filter((e) => e.id !== entry.id)].slice(0, 200) : list,
              );
            },
          );
      }
      return ch;
    },
  });
}
