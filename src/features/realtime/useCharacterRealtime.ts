import { useQueryClient } from '@tanstack/react-query';
import { useCallback } from 'react';

import { characterKeys, isCharacterMutating, putCharacter } from '@/features/characters/api';
import type { CharacterRow } from '@/rules/character';
import { useFlashes } from '@/stores/flash';

import { useRealtimeChannel } from './useRealtimeChannel';

/** Keeps an open sheet in sync across devices (owner, GM and other tabs). */
export function useCharacterRealtime(characterId: string | undefined) {
  const qc = useQueryClient();
  const bump = useFlashes((s) => s.bump);
  const reconcile = useCallback(() => {
    if (characterId) qc.invalidateQueries({ queryKey: characterKeys.detail(characterId) });
  }, [qc, characterId]);

  return useRealtimeChannel({
    name: `character:${characterId ?? 'none'}`,
    enabled: !!characterId,
    deps: [],
    reconcile,
    configure: (channel) =>
      channel.on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'characters', filter: `id=eq.${characterId}` },
        (payload) => {
          if (payload.eventType === 'DELETE') {
            qc.invalidateQueries({ queryKey: characterKeys.all });
            return;
          }
          const row = payload.new as CharacterRow;
          if (!row?.id || isCharacterMutating(qc, row.id)) return;
          putCharacter(qc, row);
          bump(row.id);
        },
      ),
  });
}
