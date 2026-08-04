import { useEffect } from 'react';
import { supabase } from '../services/supabase';

export function useCharacterRealtime(characterId, token, onUpdate) {
  useEffect(() => {
    if (!characterId || !token) return;

    supabase.auth.setSession({ access_token: token, refresh_token: '' });

    const channel = supabase
      .channel(`character-${characterId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'characters' },
        onUpdate
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'character_combat' },
        onUpdate
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'character_conditions' },
        onUpdate
      )
      .subscribe((status) => {
        console.log('Realtime status:', status);
      });

    return () => {
      supabase.removeChannel(channel);
    };
  }, [characterId, token]);
}