import { View, Text, ScrollView } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useState, useEffect, useRef, useCallback } from 'react';
import { useAuth } from '../../../store/AuthContext';
import { api } from '../../../services/api';
import { supabaseRealtime } from '../../../services/supabase';

export default function GMScreen() {
  const { id } = useLocalSearchParams();
  const { token } = useAuth();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const tokenRef = useRef(token);
  const idRef = useRef(id);

  useEffect(() => { tokenRef.current = token; }, [token]);
  useEffect(() => { idRef.current = id; }, [id]);

  const fetchSession = useCallback(async () => {
    const currentToken = tokenRef.current;
    const currentId = idRef.current;
    if (!currentToken) return;
    try {
      const data = await api.get(`/sessions/${currentId}`, currentToken);
      if (data.session) setSession(data.session);
    } catch (error) {
      console.error('Error fetching session:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSession();
  }, [id, token]);

  useEffect(() => {
    if (!token || !id) return;

    supabaseRealtime.auth.setSession({ access_token: token, refresh_token: '' });

    const channel = supabaseRealtime
      .channel(`gm-session-${id}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'character_combat' }, () => {
        fetchSession();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'session_members' }, () => {
        fetchSession();
      })
      .subscribe((status, err) => {
        console.log('GM Realtime status:', status, err);
      });

    return () => supabaseRealtime.removeChannel(channel);
  }, [id, token]);

  // Polling de respaldo cada 5 segundos
  useEffect(() => {
    if (!token || !id) return;
    const interval = setInterval(fetchSession, 5000);
    return () => clearInterval(interval);
  }, [id, token]);

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text>Cargando...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 24, paddingTop: 60 }}>
      <Text style={{ fontSize: 28, fontWeight: 'bold', marginBottom: 8 }}>{session?.name}</Text>
      <Text style={{ color: '#666', marginBottom: 24 }}>Código: {session?.invite_code}</Text>

      <Text style={{ fontSize: 18, fontWeight: '600', marginBottom: 12 }}>Personajes</Text>

      {session?.session_members?.length === 0 && (
        <Text style={{ color: '#999' }}>Ningún jugador se ha unido todavía</Text>
      )}

      {session?.session_members?.map((member) => {
        const character = member.characters;
        const hp = character?.character_combat?.current_hp ?? 0;
        const maxHp = character?.character_combat?.max_hp ?? 0;
        const hpPercent = maxHp > 0 ? hp / maxHp : 0;
        const hpColor = hpPercent > 0.5 ? '#16a34a' : hpPercent > 0.25 ? '#d97706' : '#dc2626';

        return (
          <View key={member.id} style={{ borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 16, marginBottom: 12 }}>
            <Text style={{ fontSize: 18, fontWeight: '600' }}>{character?.name}</Text>
            <Text style={{ color: '#666', marginBottom: 8 }}>
              {character?.char_class ?? 'Sin clase'} · Nivel {character?.level}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              <Text style={{ fontWeight: '600', color: hpColor }}>
                HP: {hp} / {maxHp}
              </Text>
              <View style={{ flex: 1, height: 8, backgroundColor: '#f0f0f0', borderRadius: 4 }}>
                <View style={{
                  width: `${Math.max(0, Math.min(100, hpPercent * 100))}%`,
                  height: 8,
                  backgroundColor: hpColor,
                  borderRadius: 4
                }} />
              </View>
            </View>
          </View>
        );
      })}
    </ScrollView>
  );
}