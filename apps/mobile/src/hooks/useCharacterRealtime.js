import { useEffect } from 'react';
import { supabaseRealtime } from '../services/supabase';

export function useCharacterRealtime(characterId, token, onUpdate) {
  useEffect(() => {
    if (!characterId || !token) return;

    supabaseRealtime.auth.setSession({ access_token: token, refresh_token: '' });

    const channel = supabaseRealtime
      .channel(`character-${characterId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'characters' }, onUpdate)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'character_combat' }, onUpdate)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'character_conditions' }, onUpdate)
      .subscribe((status) => {
        console.log('Character Realtime status:', status);
      });

    return () => {
      supabaseRealtime.removeChannel(channel);
    };
  }, [characterId, token]);
}