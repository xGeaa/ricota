import { View, Text, TouchableOpacity } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useState, useEffect } from 'react';
import { useAuth } from '../../../store/AuthContext';
import { api } from '../../../services/api';

export default function CharacterScreen() {
  const { id } = useLocalSearchParams();
  const { token } = useAuth();
  const [character, setCharacter] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCharacter = async () => {
      if (!token) return;
      try {
        const data = await api.get(`/characters/${id}`, token);
        setCharacter(data.character);
      } catch (error) {
        console.error('Error fetching character:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchCharacter();
  }, [id, token]);

  const updateCharacter = async (fields) => {
    const data = await api.patch(`/characters/${id}`, fields, token);
    if (data.character) {
      setCharacter(data.character);
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text>Cargando...</Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, padding: 24, paddingTop: 60 }}>
      <Text style={{ fontSize: 28, fontWeight: 'bold' }}>{character?.name}</Text>

      <Text style={{ fontSize: 18, fontWeight: '600', marginTop: 24, marginBottom: 12 }}>
        Puntuaciones de característica
      </Text>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma'].map((ability) => {
          const score = character?.character_ability_scores?.[ability] ?? 10;
          const modifier = Math.floor((score - 10) / 2);
          const label = { strength: 'FUE', dexterity: 'DES', constitution: 'CON', intelligence: 'INT', wisdom: 'SAB', charisma: 'CAR' }[ability];

          return (
            <View key={ability} style={{ width: '30%', borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, alignItems: 'center' }}>
              <Text style={{ fontSize: 12, color: '#666' }}>{label}</Text>
              <Text style={{ fontSize: 24, fontWeight: 'bold' }}>{modifier >= 0 ? `+${modifier}` : modifier}</Text>
              <Text style={{ fontSize: 12, color: '#999' }}>{score}</Text>
            </View>
          );
        })}
      </View>

      <Text style={{ fontSize: 18, fontWeight: '600', marginTop: 24, marginBottom: 12 }}>
        Puntos de Golpe
      </Text>

      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <TouchableOpacity
          onPress={() => updateCharacter({ current_hp: Math.max(0, (character.character_combat?.current_hp ?? 0) - 1) })}
          style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ color: '#fff', fontSize: 24 }}>−</Text>
        </TouchableOpacity>

        <View style={{ alignItems: 'center' }}>
          <Text style={{ fontSize: 48, fontWeight: 'bold' }}>
            {character?.character_combat?.current_hp ?? 0}
          </Text>
          <Text style={{ color: '#666' }}>/ {character?.character_combat?.max_hp ?? 0}</Text>
        </View>

        <TouchableOpacity
          onPress={() => updateCharacter({ current_hp: Math.min(character.character_combat?.max_hp ?? 0, (character.character_combat?.current_hp ?? 0) + 1) })}
          style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ color: '#fff', fontSize: 24 }}>+</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}