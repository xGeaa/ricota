import { View, Text, TouchableOpacity, ScrollView, StyleSheet, TextInput } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useState, useEffect } from 'react';
import { useAuth } from '../../../store/AuthContext';
import { api } from '../../../services/api';
import { useCharacterRealtime } from '../../../hooks/useCharacterRealtime';
import { theme } from '../../../theme';
import { Card } from '../../../components/ui/Card';
import { SectionTitle } from '../../../components/ui/SectionTitle';
import { StatBadge } from '../../../components/ui/StatBadge';
import { useTranslation } from 'react-i18next';

function CombatTab({ character, updateCharacter }) {
  const { t } = useTranslation();
  const [editingMaxHp, setEditingMaxHp] = useState(false);
  const [maxHpInput, setMaxHpInput] = useState('');

  const proficiencyBonus = (proficiency, level) => {
    const map = { untrained: 0, trained: 2, expert: 4, master: 6, legendary: 8 };
    const base = map[proficiency] ?? 0;
    return base === 0 ? 0 : base + level;
  };

  return (
    <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: 80 }}>
      <SectionTitle>{t('character.stats.title')}</SectionTitle>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        {['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma'].map((ability) => {
          const score = character?.character_ability_scores?.[ability] ?? 10;
          const modifier = Math.floor((score - 10) / 2);
          const label = t(`character.stats.${ability}`);
          return (
            <StatBadge
              key={ability}
              label={label}
              value={modifier >= 0 ? `+${modifier}` : `${modifier}`}
              subtitle={`${score}`}
              style={{ width: '30%' }}
            />
          );
        })}
      </View>

      <SectionTitle>{t('character.hp.title')}</SectionTitle>
      <Card style={{ alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.lg }}>
          <TouchableOpacity
            onPress={() => updateCharacter({
              character_combat: { current_hp: Math.max(0, (character.character_combat?.current_hp ?? 0) - 1) }
            })}
            style={styles.hpButton}
          >
            <Text style={styles.hpButtonText}>−</Text>
          </TouchableOpacity>

          <View style={{ alignItems: 'center' }}>
            <Text style={styles.hpCurrent}>{character?.character_combat?.current_hp ?? 0}</Text>
            {editingMaxHp ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <TextInput
                  style={{
                    backgroundColor: theme.colors.surfaceElevated,
                    borderWidth: 1,
                    borderColor: theme.colors.accent,
                    borderRadius: theme.radius.sm,
                    padding: 6,
                    color: theme.colors.textPrimary,
                    width: 60,
                    textAlign: 'center',
                    fontSize: 16,
                  }}
                  value={maxHpInput}
                  onChangeText={setMaxHpInput}
                  keyboardType="numeric"
                  autoFocus
                />
                <TouchableOpacity
                  onPress={() => {
                    if (maxHpInput && !isNaN(maxHpInput)) {
                      updateCharacter({ character_combat: { max_hp: parseInt(maxHpInput) } });
                    }
                    setEditingMaxHp(false);
                    setMaxHpInput('');
                  }}
                >
                  <Text style={{ color: theme.colors.accent, fontWeight: '700', fontSize: 18 }}>✓</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <TouchableOpacity onPress={() => {
                setMaxHpInput(String(character?.character_combat?.max_hp ?? 0));
                setEditingMaxHp(true);
              }}>
                <Text style={styles.hpMax}>/ {character?.character_combat?.max_hp ?? 0} ✎</Text>
              </TouchableOpacity>
            )}
          </View>

          <TouchableOpacity
            onPress={() => updateCharacter({
              character_combat: { current_hp: Math.min(character.character_combat?.max_hp ?? 0, (character.character_combat?.current_hp ?? 0) + 1) }
            })}
            style={styles.hpButton}
          >
            <Text style={styles.hpButtonText}>+</Text>
          </TouchableOpacity>
        </View>

        {(character?.character_combat?.max_hp ?? 0) > 0 && (
          <View style={styles.hpBar}>
            {(() => {
              const pct = (character.character_combat.current_hp / character.character_combat.max_hp);
              const color = pct > 0.5 ? theme.colors.success : pct > 0.25 ? theme.colors.warning : theme.colors.danger;
              return <View style={[styles.hpBarFill, { width: `${Math.max(0, Math.min(100, pct * 100))}%`, backgroundColor: color }]} />;
            })()}
          </View>
        )}
      </Card>

      <SectionTitle>{t('character.saves.title')}</SectionTitle>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: theme.spacing.sm }}>
        {[
          { label: t('character.saves.fortitude'), key: 'fortitude_proficiency', ability: 'constitution' },
          { label: t('character.saves.reflex'), key: 'reflex_proficiency', ability: 'dexterity' },
          { label: t('character.saves.will'), key: 'will_proficiency', ability: 'wisdom' },
        ].map(({ label, key, ability }) => {
          const score = character?.character_ability_scores?.[ability] ?? 10;
          const mod = Math.floor((score - 10) / 2);
          const prof = character?.character_saving_throws?.[key] ?? 'untrained';
          const total = mod + proficiencyBonus(prof, character?.level ?? 1);
          return (
            <StatBadge
              key={key}
              label={label}
              value={total >= 0 ? `+${total}` : `${total}`}
              subtitle={prof.slice(0, 2).toUpperCase()}
              style={{ flex: 1 }}
            />
          );
        })}
      </View>

      <SectionTitle>{t('character.weapons.title')}</SectionTitle>
      {character?.character_weapons?.length > 0 ? (
        <View style={{ gap: theme.spacing.sm }}>
          {character.character_weapons.map((weapon) => {
            const ability = weapon.ability_used === 'dexterity' ? 'dexterity' : 'strength';
            const score = character?.character_ability_scores?.[ability] ?? 10;
            const mod = Math.floor((score - 10) / 2);
            const bonus = mod + proficiencyBonus(weapon.proficiency, character?.level ?? 1);
            return (
              <Card key={weapon.id}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={styles.weaponName}>{weapon.name}</Text>
                  <Text style={styles.weaponBonus}>{bonus >= 0 ? `+${bonus}` : bonus}</Text>
                </View>
                <Text style={styles.weaponMeta}>{weapon.damage_dice} {weapon.damage_type} · {weapon.type}</Text>
              </Card>
            );
          })}
        </View>
      ) : (
        <Text style={styles.emptyText}>{t('character.weapons.empty')}</Text>
      )}

      <SectionTitle>{t('character.conditions.title')}</SectionTitle>
      {character?.character_conditions?.length > 0 ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
          {character.character_conditions.map((c) => (
            <View key={c.id} style={styles.conditionChip}>
              <Text style={styles.conditionText}>
                {c.condition_name}{c.value > 0 ? ` ${c.value}` : ''}
              </Text>
            </View>
          ))}
        </View>
      ) : (
        <Text style={styles.emptyText}>{t('character.conditions.empty')}</Text>
      )}
    </ScrollView>
  );
}

function SkillsTab({ character }) {
  const { t } = useTranslation();

  const proficiencyBonus = (proficiency, level) => {
    const map = { untrained: 0, trained: 2, expert: 4, master: 6, legendary: 8 };
    const base = map[proficiency] ?? 0;
    return base === 0 ? 0 : base + level;
  };

  const skills = [
    { key: 'acrobatics', ability: 'dexterity' },
    { key: 'arcana', ability: 'intelligence' },
    { key: 'crafting', ability: 'intelligence' },
    { key: 'athletics', ability: 'strength' },
    { key: 'diplomacy', ability: 'charisma' },
    { key: 'deception', ability: 'charisma' },
    { key: 'intimidation', ability: 'charisma' },
    { key: 'performance', ability: 'charisma' },
    { key: 'thievery', ability: 'dexterity' },
    { key: 'medicine', ability: 'wisdom' },
    { key: 'nature', ability: 'wisdom' },
    { key: 'occultism', ability: 'intelligence' },
    { key: 'religion', ability: 'wisdom' },
    { key: 'stealth', ability: 'dexterity' },
    { key: 'society', ability: 'intelligence' },
    { key: 'survival', ability: 'wisdom' },
  ];

  return (
    <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: 80 }}>
      <SectionTitle>{t('character.skills.title')}</SectionTitle>
      {skills.map(({ key, ability }) => {
        const score = character?.character_ability_scores?.[ability] ?? 10;
        const mod = Math.floor((score - 10) / 2);
        const skill = character?.character_skills?.find(s => s.skill_name === key);
        const prof = skill?.proficiency ?? 'untrained';
        const total = mod + proficiencyBonus(prof, character?.level ?? 1);
        const profColor = {
          untrained: theme.colors.textMuted,
          trained: theme.colors.textSecondary,
          expert: theme.colors.accent,
          master: theme.colors.accentLight,
          legendary: '#a78bfa',
        }[prof] ?? theme.colors.textMuted;

        return (
          <View key={key} style={styles.skillRow}>
            <View style={[styles.profDot, { backgroundColor: profColor }]} />
            <Text style={styles.skillLabel}>{t(`character.skills.${key}`)}</Text>
            <Text style={[styles.skillProf, { color: profColor }]}>{prof.slice(0, 2).toUpperCase()}</Text>
            <Text style={styles.skillValue}>{total >= 0 ? `+${total}` : total}</Text>
          </View>
        );
      })}
    </ScrollView>
  );
}

function EquipmentTab({ character }) {
  const { t } = useTranslation();

  return (
    <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, paddingBottom: 80 }}>
      <SectionTitle>{t('character.inventory.title')}</SectionTitle>
      {character?.character_inventory?.length > 0 ? (
        <Card>
          {character.character_inventory.map((item, i) => (
            <View key={item.id} style={[styles.itemRow, i < character.character_inventory.length - 1 && styles.itemBorder]}>
              <Text style={styles.itemName}>{item.name}</Text>
              <Text style={styles.itemMeta}>x{item.quantity} · {item.bulk}c</Text>
            </View>
          ))}
        </Card>
      ) : (
        <Text style={styles.emptyText}>{t('character.inventory.empty')}</Text>
      )}

      {character?.character_inventory?.length > 0 && (
        <>
          <SectionTitle>{t('character.inventory.coins')}</SectionTitle>
          <Card style={{ flexDirection: 'row', justifyContent: 'space-around' }}>
            {[
              { label: 'PC', key: 'coins_cp', color: '#92400e' },
              { label: 'PP', key: 'coins_sp', color: theme.colors.textSecondary },
              { label: 'PO', key: 'coins_gp', color: theme.colors.accent },
              { label: 'PPt', key: 'coins_pp', color: '#a78bfa' },
            ].map(({ label, key, color }) => {
              const total = character.character_inventory.reduce((sum, item) => sum + (item[key] ?? 0), 0);
              return (
                <View key={key} style={{ alignItems: 'center' }}>
                  <Text style={{ fontSize: 20, fontWeight: '700', color }}>{total}</Text>
                  <Text style={{ fontSize: 11, color: theme.colors.textMuted }}>{label}</Text>
                </View>
              );
            })}
          </Card>
        </>
      )}

      {character?.character_spellcasting?.length > 0 && (
        <>
          <SectionTitle>{t('character.magic.title')}</SectionTitle>
          {character.character_spellcasting.map((casting) => (
            <Card key={casting.id} style={{ marginBottom: theme.spacing.sm }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: theme.spacing.sm }}>
                <Text style={{ fontWeight: '700', color: theme.colors.accent, textTransform: 'capitalize' }}>
                  {casting.tradition}
                </Text>
                <Text style={{ color: theme.colors.textSecondary, textTransform: 'capitalize' }}>
                  {casting.casting_type}
                </Text>
              </View>

              {casting.character_spell_slots?.length > 0 && (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: theme.spacing.sm }}>
                  {casting.character_spell_slots
                    .sort((a, b) => a.spell_level - b.spell_level)
                    .map((slot) => {
                      const used = slot.slots_used >= slot.slots_max;
                      return (
                        <View key={slot.id} style={[styles.slotBadge, used && styles.slotBadgeUsed]}>
                          <Text style={{ fontSize: 10, color: theme.colors.textMuted }}>N{slot.spell_level}</Text>
                          <Text style={{ fontWeight: '700', color: used ? theme.colors.danger : theme.colors.textPrimary }}>
                            {slot.slots_max - slot.slots_used}/{slot.slots_max}
                          </Text>
                        </View>
                      );
                    })}
                </View>
              )}

              {casting.character_spells?.map((spell) => (
                <View key={spell.id} style={styles.spellRow}>
                  <Text style={styles.spellName}>{spell.name}</Text>
                  <Text style={styles.spellLevel}>
                    {spell.spell_level === 0 ? t('character.magic.cantrip') : `N${spell.spell_level}`}
                  </Text>
                </View>
              ))}
            </Card>
          ))}
        </>
      )}
    </ScrollView>
  );
}

export default function CharacterScreen() {
  const { id } = useLocalSearchParams();
  const { token } = useAuth();
  const { t } = useTranslation();
  const [character, setCharacter] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState(0);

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
    if (data.character) setCharacter(data.character);
  };

  const handleRealtimeUpdate = async () => {
    if (!token) return;
    const data = await api.get(`/characters/${id}`, token);
    if (data.character) setCharacter(data.character);
  };

  useCharacterRealtime(id, token, handleRealtimeUpdate);

  if (loading) {
    return (
      <View style={styles.centered}>
        <Text style={{ color: theme.colors.textSecondary }}>{t('common.loading')}</Text>
      </View>
    );
  }

  const tabs = [
    t('character.tabs.combat'),
    t('character.tabs.skills'),
    t('character.tabs.equipment'),
  ];

  return (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backText}>‹</Text>
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={styles.characterName}>{character?.name}</Text>
          <Text style={styles.characterMeta}>
            {character?.char_class ?? t('characters.noClass')} · {t('characters.level')} {character?.level}
          </Text>
        </View>
      </View>

      <View style={styles.tabBar}>
        {tabs.map((tab, i) => (
          <TouchableOpacity
            key={tab}
            onPress={() => setActiveTab(i)}
            style={[styles.tab, activeTab === i && styles.tabActive]}
          >
            <Text style={[styles.tabText, activeTab === i && styles.tabTextActive]}>{tab}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {activeTab === 0 && <CombatTab character={character} updateCharacter={updateCharacter} />}
      {activeTab === 1 && <SkillsTab character={character} />}
      {activeTab === 2 && <EquipmentTab character={character} />}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: theme.colors.background },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: theme.colors.background },
  headerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: theme.spacing.lg,
    paddingTop: 60,
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  backButton: { marginRight: theme.spacing.md },
  backText: { fontSize: 32, color: theme.colors.accent, lineHeight: 36 },
  characterName: { fontSize: 22, fontWeight: '700', color: theme.colors.textPrimary },
  characterMeta: { fontSize: 13, color: theme.colors.textSecondary, marginTop: 2 },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: theme.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: theme.colors.border,
  },
  tab: { flex: 1, paddingVertical: theme.spacing.md, alignItems: 'center' },
  tabActive: { borderBottomWidth: 2, borderBottomColor: theme.colors.accent },
  tabText: { fontSize: 13, fontWeight: '600', color: theme.colors.textMuted, letterSpacing: 0.5 },
  tabTextActive: { color: theme.colors.accent },
  hpButton: {
    width: 48, height: 48, borderRadius: theme.radius.full,
    backgroundColor: theme.colors.surfaceElevated,
    borderWidth: 1, borderColor: theme.colors.border,
    alignItems: 'center', justifyContent: 'center',
  },
  hpButtonText: { fontSize: 24, color: theme.colors.textPrimary },
  hpCurrent: { fontSize: 52, fontWeight: '700', color: theme.colors.textPrimary, lineHeight: 56 },
  hpMax: { fontSize: 16, color: theme.colors.textSecondary, textAlign: 'center' },
  hpBar: {
    width: '100%', height: 6,
    backgroundColor: theme.colors.border,
    borderRadius: theme.radius.full,
    marginTop: theme.spacing.md,
    overflow: 'hidden',
  },
  hpBarFill: { height: 6, borderRadius: theme.radius.full },
  weaponName: { fontSize: 16, fontWeight: '600', color: theme.colors.textPrimary },
  weaponBonus: { fontSize: 16, fontWeight: '700', color: theme.colors.accent },
  weaponMeta: { fontSize: 13, color: theme.colors.textSecondary, marginTop: 4 },
  conditionChip: {
    backgroundColor: theme.colors.dangerBg,
    borderRadius: theme.radius.full,
    paddingHorizontal: theme.spacing.md,
    paddingVertical: theme.spacing.xs,
  },
  conditionText: { color: theme.colors.danger, fontWeight: '600', fontSize: 13 },
  skillRow: {
    flexDirection: 'row', alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: theme.colors.border,
  },
  profDot: { width: 8, height: 8, borderRadius: 4, marginRight: theme.spacing.sm },
  skillLabel: { flex: 1, fontSize: 15, color: theme.colors.textPrimary },
  skillProf: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5, marginRight: theme.spacing.sm },
  skillValue: { fontSize: 17, fontWeight: '700', color: theme.colors.textPrimary, width: 36, textAlign: 'right' },
  itemRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: theme.spacing.sm },
  itemBorder: { borderBottomWidth: 1, borderBottomColor: theme.colors.border },
  itemName: { fontSize: 15, color: theme.colors.textPrimary },
  itemMeta: { fontSize: 13, color: theme.colors.textSecondary },
  slotBadge: { borderWidth: 1, borderColor: theme.colors.border, borderRadius: theme.radius.sm, padding: 6, alignItems: 'center', minWidth: 44 },
  slotBadgeUsed: { borderColor: theme.colors.danger, backgroundColor: theme.colors.dangerBg },
  spellRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6, borderTopWidth: 1, borderTopColor: theme.colors.border },
  spellName: { fontSize: 14, color: theme.colors.textPrimary },
  spellLevel: { fontSize: 12, color: theme.colors.textSecondary },
  emptyText: { color: theme.colors.textMuted, fontStyle: 'italic' },
});