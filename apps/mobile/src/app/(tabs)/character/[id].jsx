import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { useState, useEffect } from 'react';
import { useAuth } from '../../../store/AuthContext';
import { api } from '../../../services/api';
import { useCharacterRealtime } from '../../../hooks/useCharacterRealtime';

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

  const handleRealtimeUpdate = async () => {
    if (!token) return;
    const data = await api.get(`/characters/${id}`, token);
    if (data.character) {
      setCharacter(data.character);
    }
  };

  useCharacterRealtime(id, token, handleRealtimeUpdate);

  const proficiencyBonus = (proficiency, level) => {
    const map = { untrained: 0, trained: 2, expert: 4, master: 6, legendary: 8 };
    const base = map[proficiency] ?? 0;
    return base === 0 ? 0 : base + level;
  };

  if (loading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <Text>Cargando...</Text>
      </View>
    );
  }

  return (
    <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 24, paddingTop: 60 }}>

      {/* Nombre */}
      <Text style={{ fontSize: 28, fontWeight: 'bold' }}>{character?.name}</Text>

      {/* Puntuaciones de característica */}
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

      {/* Puntos de golpe */}
      <Text style={{ fontSize: 18, fontWeight: '600', marginTop: 24, marginBottom: 12 }}>
        Puntos de Golpe
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
        <TouchableOpacity
          onPress={() => updateCharacter({
            character_combat: { current_hp: Math.max(0, (character.character_combat?.current_hp ?? 0) - 1) }
          })}
          style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ color: '#fff', fontSize: 24 }}>−</Text>
        </TouchableOpacity>

        <View style={{ alignItems: 'center' }}>
          <Text style={{ fontSize: 48, fontWeight: 'bold' }}>
            {character?.character_combat?.current_hp ?? 0}
          </Text>
          <TouchableOpacity
            onPress={() => {
              const current = character?.character_combat?.max_hp ?? 0;
              const input = prompt(`Máximo de HP (actual: ${current})`);
              if (input && !isNaN(input)) {
                updateCharacter({ character_combat: { max_hp: parseInt(input) } });
              }
            }}
          >
            <Text style={{ color: '#666' }}>/ {character?.character_combat?.max_hp ?? 0} ✎</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={() => updateCharacter({
            character_combat: { current_hp: Math.min(character.character_combat?.max_hp ?? 0, (character.character_combat?.current_hp ?? 0) + 1) }
          })}
          style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: '#000', alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ color: '#fff', fontSize: 24 }}>+</Text>
        </TouchableOpacity>
      </View>

      {/* Tiradas de salvación */}
      <Text style={{ fontSize: 18, fontWeight: '600', marginTop: 24, marginBottom: 12 }}>
        Tiradas de salvación
      </Text>
      <View style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
        {[
          { label: 'Fortaleza', key: 'fortitude_proficiency', ability: 'constitution' },
          { label: 'Reflejos', key: 'reflex_proficiency', ability: 'dexterity' },
          { label: 'Voluntad', key: 'will_proficiency', ability: 'wisdom' },
        ].map(({ label, key, ability }) => {
          const abilityScore = character?.character_ability_scores?.[ability] ?? 10;
          const abilityMod = Math.floor((abilityScore - 10) / 2);
          const proficiency = character?.character_saving_throws?.[key] ?? 'untrained';
          const total = abilityMod + proficiencyBonus(proficiency, character?.level ?? 1);
          return (
            <View key={key} style={{ alignItems: 'center', borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, width: '30%' }}>
              <Text style={{ fontSize: 12, color: '#666' }}>{label}</Text>
              <Text style={{ fontSize: 24, fontWeight: 'bold' }}>{total >= 0 ? `+${total}` : total}</Text>
              <Text style={{ fontSize: 10, color: '#999' }}>{proficiency}</Text>
            </View>
          );
        })}
      </View>

      {/* Habilidades */}
      <Text style={{ fontSize: 18, fontWeight: '600', marginTop: 24, marginBottom: 12 }}>
        Habilidades
      </Text>
      <View style={{ gap: 8 }}>
        {[
          { label: 'Acrobacias', ability: 'dexterity', key: 'acrobatics' },
          { label: 'Arcanos', ability: 'intelligence', key: 'arcana' },
          { label: 'Artesanía', ability: 'intelligence', key: 'crafting' },
          { label: 'Atletismo', ability: 'strength', key: 'athletics' },
          { label: 'Diplomacia', ability: 'charisma', key: 'diplomacy' },
          { label: 'Engaño', ability: 'charisma', key: 'deception' },
          { label: 'Intimidación', ability: 'charisma', key: 'intimidation' },
          { label: 'Interpretación', ability: 'charisma', key: 'performance' },
          { label: 'Latrocinio', ability: 'dexterity', key: 'thievery' },
          { label: 'Medicina', ability: 'wisdom', key: 'medicine' },
          { label: 'Naturaleza', ability: 'wisdom', key: 'nature' },
          { label: 'Ocultismo', ability: 'intelligence', key: 'occultism' },
          { label: 'Religión', ability: 'wisdom', key: 'religion' },
          { label: 'Sigilo', ability: 'dexterity', key: 'stealth' },
          { label: 'Sociedad', ability: 'intelligence', key: 'society' },
          { label: 'Supervivencia', ability: 'wisdom', key: 'survival' },
        ].map(({ label, ability, key }) => {
          const score = character?.character_ability_scores?.[ability] ?? 10;
          const abilityMod = Math.floor((score - 10) / 2);
          const skill = character?.character_skills?.find(s => s.skill_name === key);
          const proficiency = skill?.proficiency ?? 'untrained';
          const total = abilityMod + proficiencyBonus(proficiency, character?.level ?? 1);
          return (
            <View key={key} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: '#f0f0f0' }}>
              <Text style={{ fontSize: 15 }}>{label}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={{ fontSize: 12, color: '#999' }}>{proficiency.slice(0, 2).toUpperCase()}</Text>
                <Text style={{ fontSize: 18, fontWeight: '600', width: 40, textAlign: 'right' }}>{total >= 0 ? `+${total}` : total}</Text>
              </View>
            </View>
          );
        })}
      </View>

      {/* Armas */}
      <Text style={{ fontSize: 18, fontWeight: '600', marginTop: 24, marginBottom: 12 }}>
        Armas
      </Text>
      {character?.character_weapons?.length > 0 ? (
        <View style={{ gap: 8 }}>
          {character.character_weapons.map((weapon) => {
            const ability = weapon.ability_used === 'dexterity' ? 'dexterity' : 'strength';
            const score = character?.character_ability_scores?.[ability] ?? 10;
            const abilityMod = Math.floor((score - 10) / 2);
            const attackBonus = abilityMod + proficiencyBonus(weapon.proficiency, character?.level ?? 1);
            return (
              <View key={weapon.id} style={{ borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={{ fontSize: 16, fontWeight: '600' }}>{weapon.name}</Text>
                  <Text style={{ fontSize: 16, fontWeight: '600' }}>{attackBonus >= 0 ? `+${attackBonus}` : attackBonus}</Text>
                </View>
                <Text style={{ color: '#666', marginTop: 4 }}>{weapon.damage_dice} {weapon.damage_type} · {weapon.type}</Text>
              </View>
            );
          })}
        </View>
      ) : (
        <Text style={{ color: '#999' }}>Sin armas</Text>
      )}

      {/* Condiciones activas */}
      <Text style={{ fontSize: 18, fontWeight: '600', marginTop: 24, marginBottom: 12 }}>
        Condiciones
      </Text>
      {character?.character_conditions?.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {character.character_conditions.map((condition) => (
            <View key={condition.id} style={{ backgroundColor: '#fee2e2', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 6 }}>
              <Text style={{ color: '#dc2626', fontWeight: '600' }}>
                {condition.condition_name}{condition.value > 0 ? ` ${condition.value}` : ''}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={{ color: '#999' }}>Sin condiciones activas</Text>
      )}

      {/* Magia */}
      {character?.character_spellcasting?.length > 0 && (
        <>
          <Text style={{ fontSize: 18, fontWeight: '600', marginTop: 24, marginBottom: 12 }}>
            Magia
          </Text>
          {character.character_spellcasting.map((casting) => (
            <View key={casting.id} style={{ marginBottom: 16 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                <Text style={{ fontWeight: '600', textTransform: 'capitalize' }}>{casting.tradition}</Text>
                <Text style={{ color: '#666', textTransform: 'capitalize' }}>{casting.casting_type}</Text>
              </View>

              {casting.focus_points_max > 0 && (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                  <Text style={{ color: '#666' }}>Puntos de foco:</Text>
                  <Text style={{ fontWeight: '600' }}>{casting.focus_points_current} / {casting.focus_points_max}</Text>
                </View>
              )}

              {casting.character_spell_slots?.length > 0 && (
                <View style={{ marginBottom: 8 }}>
                  <Text style={{ color: '#666', marginBottom: 4 }}>Espacios de conjuro:</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {casting.character_spell_slots
                      .sort((a, b) => a.spell_level - b.spell_level)
                      .map((slot) => (
                        <View key={slot.id} style={{
                          borderWidth: 1,
                          borderColor: slot.slots_used >= slot.slots_max ? '#dc2626' : '#ddd',
                          borderRadius: 6,
                          padding: 6,
                          alignItems: 'center',
                          minWidth: 44
                        }}>
                          <Text style={{ fontSize: 10, color: '#666' }}>Niv {slot.spell_level}</Text>
                          <Text style={{ fontWeight: '600', color: slot.slots_used >= slot.slots_max ? '#dc2626' : '#000' }}>
                            {slot.slots_max - slot.slots_used}/{slot.slots_max}
                          </Text>
                        </View>
                      ))}
                  </View>
                </View>
              )}

              {casting.character_spells?.length > 0 && (
                <View>
                  <Text style={{ color: '#666', marginBottom: 4 }}>Conjuros:</Text>
                  {casting.character_spells
                    .sort((a, b) => a.spell_level - b.spell_level)
                    .map((spell) => (
                      <View key={spell.id} style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        paddingVertical: 6,
                        borderBottomWidth: 1,
                        borderBottomColor: '#f0f0f0'
                      }}>
                        <Text style={{ fontSize: 15 }}>{spell.name}</Text>
                        <Text style={{ color: '#666', fontSize: 13 }}>
                          {spell.spell_level === 0 ? 'Truco' : `Niv ${spell.spell_level}`}
                        </Text>
                      </View>
                    ))}
                </View>
              )}
            </View>
          ))}
        </>
      )}

    {/* Inventario */}
    <Text style={{ fontSize: 18, fontWeight: '600', marginTop: 24, marginBottom: 12 }}>
    Inventario
    </Text>

    {character?.character_inventory?.length > 0 ? (
    <View style={{ gap: 8 }}>
        {character.character_inventory.map((item) => (
        <View key={item.id} style={{
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            paddingVertical: 8,
            borderBottomWidth: 1,
            borderBottomColor: '#f0f0f0'
        }}>
            <View style={{ flex: 1 }}>
            <Text style={{ fontSize: 15 }}>{item.name}</Text>
            {item.notes && <Text style={{ fontSize: 12, color: '#999' }}>{item.notes}</Text>}
            </View>
            <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ color: '#666', fontSize: 13 }}>x{item.quantity}</Text>
            <Text style={{ color: '#999', fontSize: 11 }}>{item.bulk}c</Text>
            </View>
        </View>
        ))}

        {/* Monedas */}
        <View style={{ flexDirection: 'row', justifyContent: 'space-around', marginTop: 12, padding: 12, backgroundColor: '#f9f9f9', borderRadius: 8 }}>
        {[
            { label: 'PC', key: 'coins_cp', color: '#92400e' },
            { label: 'PP', key: 'coins_sp', color: '#6b7280' },
            { label: 'PO', key: 'coins_gp', color: '#b45309' },
            { label: 'PPt', key: 'coins_pp', color: '#6d28d9' },
        ].map(({ label, key, color }) => {
            const total = character.character_inventory.reduce((sum, item) => sum + (item[key] ?? 0), 0);
            return (
            <View key={key} style={{ alignItems: 'center' }}>
                <Text style={{ fontSize: 18, fontWeight: 'bold', color }}>{total}</Text>
                <Text style={{ fontSize: 11, color: '#666' }}>{label}</Text>
            </View>
            );
        })}
        </View>
    </View>
    ) : (
    <Text style={{ color: '#999', marginBottom: 40 }}>Sin objetos</Text>
    )}

    </ScrollView>
  );
}