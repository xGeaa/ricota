import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BottomSheet, Button, Chip, IconButton, Section, Segmented, Text, TextField } from '@/components/ui';
import { toJson, type useUpdateCharacter } from '@/features/characters/api';
import type { SheetModel } from '@/features/characters/useSheet';
import { newEntryId } from '@/rules/character';
import { SKILL_ABILITY } from '@/rules/data/skills';
import { rankKey } from '@/rules/proficiency';
import { SKILLS, type Rank, type SkillId } from '@/rules/types';
import { useTheme } from '@/theme/ThemeProvider';

import { StatRow, type StatTarget } from './StatSheet';

interface SkillsTabProps {
  model: SheetModel;
  canEdit: boolean;
  update: ReturnType<typeof useUpdateCharacter>;
  onStat: (target: StatTarget) => void;
}

const RANK_OPTIONS = (t: (k: string) => string) =>
  ([0, 1, 2, 3, 4] as Rank[]).map((r) => ({
    value: String(r) as '0',
    label: t(`rules.ranks.${rankKey(r)}.short`),
  }));

export function SkillsTab({ model, canEdit, update, onStat }: SkillsTabProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { sheet, character } = model;
  const [editing, setEditing] = useState<SkillId | null>(null);
  const [loreOpen, setLoreOpen] = useState(false);
  const [loreName, setLoreName] = useState('');

  const setRank = (skill: SkillId, rank: Rank) => {
    update.mutate({ skill_ranks: toJson({ ...character.skillRanks, [skill]: rank }) });
  };

  const addLore = () => {
    const name = loreName.trim();
    if (!name) return;
    update.mutate({ lores: toJson([...character.lores, { id: newEntryId('lore'), name, rank: 1 }]) });
    setLoreName('');
    setLoreOpen(false);
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <Section title={t('sheet.tabs.skills')}>
        <View style={{ gap: spacing.xs }}>
          {SKILLS.map((skill) => (
            <View key={skill} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
              <View style={{ flex: 1 }}>
                <StatRow
                  label={t(`rules.skills.${skill}`)}
                  sublabel={t(`rules.abilities.${SKILL_ABILITY[skill]}.short`)}
                  stat={sheet.skills[skill]}
                  onPress={() => onStat({ label: t(`rules.skills.${skill}`), stat: sheet.skills[skill] })}
                />
              </View>
              {canEdit ? (
                <IconButton
                  icon="tune-variant"
                  size={40}
                  color="textSubtle"
                  label={t('sheet.editRank', { skill: t(`rules.skills.${skill}`) })}
                  onPress={() => setEditing(skill)}
                />
              ) : null}
            </View>
          ))}
        </View>
      </Section>

      <Section
        title={t('sheet.lores')}
        action={
          canEdit ? (
            <Button
              size="sm"
              variant="ghost"
              icon="plus"
              label={t('common.add')}
              onPress={() => setLoreOpen(true)}
            />
          ) : null
        }>
        {sheet.lores.length === 0 ? (
          <Text variant="caption" color="textSubtle">
            {t('sheet.noLores')}
          </Text>
        ) : (
          <View style={{ gap: spacing.xs }}>
            {sheet.lores.map((lore) => (
              <View key={lore.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                <View style={{ flex: 1 }}>
                  <StatRow
                    label={lore.name}
                    sublabel={t('rules.abilities.int.short')}
                    stat={lore}
                    onPress={() => onStat({ label: lore.name, stat: lore })}
                  />
                </View>
                {canEdit ? (
                  <IconButton
                    icon="delete-outline"
                    size={40}
                    color="textSubtle"
                    label={t('common.removeItem', { name: lore.name })}
                    onPress={() =>
                      update.mutate({ lores: toJson(character.lores.filter((l) => l.id !== lore.id)) })
                    }
                  />
                ) : null}
              </View>
            ))}
          </View>
        )}
      </Section>

      <BottomSheet
        visible={!!editing}
        onClose={() => setEditing(null)}
        title={editing ? t(`rules.skills.${editing}`) : ''}
        subtitle={t('sheet.rankHint')}>
        {editing ? (
          <>
            <Segmented
              label={t('sheet.rank')}
              value={String(character.skillRanks[editing] ?? 0) as '0'}
              options={RANK_OPTIONS(t)}
              onChange={(v) => setRank(editing, Number(v) as Rank)}
            />
            <Chip
              label={t(`rules.ranks.${rankKey((character.skillRanks[editing] ?? 0) as Rank)}.name`)}
              tone="info"
            />
          </>
        ) : null}
      </BottomSheet>

      <BottomSheet
        visible={loreOpen}
        onClose={() => setLoreOpen(false)}
        title={t('sheet.addLore')}
        footer={
          <Button
            style={{ flex: 1 }}
            label={t('common.add')}
            icon="plus"
            disabled={!loreName.trim()}
            onPress={addLore}
          />
        }>
        <TextField
          label={t('sheet.loreName')}
          value={loreName}
          onChangeText={setLoreName}
          maxLength={40}
          placeholder={t('sheet.lorePlaceholder')}
          autoFocus
          onSubmitEditing={addLore}
        />
      </BottomSheet>
    </View>
  );
}
