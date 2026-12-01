/**
 * Private notes of a character: readable only by its owner and the GM of the
 * table it sits at (RLS on character_notes); only the owner writes them.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { unwrap } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export const privateNotesKey = (characterId: string) => ['characters', characterId, 'private-notes'] as const;

export function usePrivateNotes(characterId: string, enabled = true) {
  return useQuery({
    queryKey: privateNotesKey(characterId),
    enabled,
    queryFn: async () =>
      unwrap(
        await supabase
          .from('character_notes')
          .select('body, updated_at')
          .eq('character_id', characterId)
          .maybeSingle(),
      ),
  });
}

export function useSavePrivateNotes(characterId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: string) =>
      unwrap(
        await supabase
          .from('character_notes')
          .upsert({ character_id: characterId, body }, { onConflict: 'character_id' })
          .select('body, updated_at')
          .single(),
      ),
    onSuccess: (row) => qc.setQueryData(privateNotesKey(characterId), row),
  });
}
