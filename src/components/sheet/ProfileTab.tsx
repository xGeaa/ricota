import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Chip, Section, Segmented, Stepper, Text, TextField } from '@/components/ui';
import { toJson, type useUpdateCharacter } from '@/features/characters/api';
import type { SheetModel } from '@/features/characters/useSheet';
import { useAutosave } from '@/lib/useAutosave';
import { rankKey } from '@/rules/proficiency';
import type { Details, RankOverrides } from '@/rules/schemas';
import { ABILITIES, TRADITIONS, type Rank } from '@/rules/types';
import { useTheme } from '@/theme/ThemeProvider';
import { ruleNames } from '@/i18n/names';
import { optionGroupsFor, optionsInGroup } from '@/rules/data/classOptions';

interface ProfileTabProps {
  model: SheetModel;
  canEdit: boolean;
  update: ReturnType<typeof useUpdateCharacter>;
  onDelete?: () => void;
}

type TextDetail = 'pronouns' | 'age' | 'deity' | 'appearance' | 'personality' | 'backstory';

function DetailField({
  field,
  model,
  canEdit,
  update,
  multiline,
}: {
  field: TextDetail;
  model: SheetModel;
  canEdit: boolean;
  update: ProfileTabProps['update'];
  multiline?: boolean;
}) {
  const { t } = useTranslation();
  const persisted = model.character.details[field] ?? '';
  const [value, setValue] = useState(persisted);
  useAutosave(value, persisted, (v) => {
    if (canEdit)
      update.mutate({
        details: toJson({ ...model.character.details, [field]: v.trim() || undefined } satisfies Details),
      });
  });
  return (
    <TextField
      label={t(`sheet.${field}`)}
      value={value}
      onChangeText={setValue}
      editable={canEdit}
      multiline={multiline}
      maxLength={multiline ? 6000 : 60}
    />
  );
}

const OVERRIDE_KEYS: (keyof Omit<RankOverrides, 'tradition'>)[] = [
  'perception',
  'fortitude',
  'reflex',
  'will',
  'classDC',
  'spellcasting',
  'unarmored',
  'light',
  'medium',
  'heavy',
  'unarmed',
  'simple',
  'martial',
  'advanced',
];

export function ProfileTab({ model, canEdit, update, onDelete }: ProfileTabProps) {
  const { t } = useTranslation();
  const names = ruleNames(t);
  const { spacing } = useTheme();
  const { character, sheet, row } = model;
  const [notes, setNotes] = useState(character.notes);
  const [languages, setLanguages] = useState((character.details.languages ?? []).join(', '));
  const [advanced, setAdvanced] = useState(false);

  useAutosave(notes, character.notes, (v) => canEdit && update.mutate({ notes: v }));
  useAutosave(languages, (character.details.languages ?? []).join(', '), (v) => {
    if (!canEdit) return;
    const list = v
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)
      .slice(0, 20);
    update.mutate({ details: toJson({ ...character.details, languages: list }) });
  });

  const setOverride = (key: keyof RankOverrides, value: Rank | null) => {
    const next: Record<string, unknown> = { ...character.rankOverrides };
    if (value === null) delete next[key];
    else next[key] = value;
    update.mutate({ rank_overrides: toJson(next) });
  };

  const autoRank = (key: (typeof OVERRIDE_KEYS)[number]): Rank => {
    if (key === 'perception') return sheet.perception.rank;
    if (key === 'fortitude' || key === 'reflex' || key === 'will') return sheet.saves[key].rank;
    if (key === 'classDC') return sheet.classDC.rank;
    if (key === 'spellcasting') return sheet.spellcasting?.attack.rank ?? 0;
    if (key === 'unarmored' || key === 'light' || key === 'medium' || key === 'heavy')
      return sheet.ranks.armor[key];
    return sheet.ranks.weapons[key];
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <Section title={t('sheet.build')}>
        <Card padding={spacing.md}>
          {[
            [
              t('wizard.steps.ancestry.title'),
              `${names.ancestry(row.ancestry_id)}${row.heritage_id ? ` · ${names.heritage(row.heritage_id)}` : ''}`,
            ],
            [t('wizard.steps.background.title'), names.background(row.background_id)],
            [t('wizard.steps.class.title'), t(`rules.classes.${row.class_id}.name`)],
            ...Object.entries(character.details.options ?? {}).map(([group, id]) => [
              t(`rules.optionGroups.${group}`, { defaultValue: group }),
              names.option(id),
            ]),
            [t('wizard.keyAbility'), t(`rules.abilities.${character.keyAbility}.name`)],
            [t('sheet.size'), sheet.ancestry ? t(`rules.sizes.${sheet.ancestry.size}`) : '—'],
            [t('sheet.vision'), sheet.ancestry ? t(`rules.vision.${sheet.ancestry.vision}`) : '—'],
          ].map(([label, value]) => (
            <View key={label} style={styles.kv}>
              <Text color="textMuted" style={styles.flex}>
                {label}
              </Text>
              <Text variant="bodyStrong">{value}</Text>
            </View>
          ))}
        </Card>
      </Section>

      <Section title={t('sheet.identity')}>
        <View style={{ gap: spacing.md }}>
          <DetailField field="pronouns" model={model} canEdit={canEdit} update={update} />
          <DetailField field="age" model={model} canEdit={canEdit} update={update} />
          <DetailField field="deity" model={model} canEdit={canEdit} update={update} />
          <TextField
            label={t('sheet.languages')}
            hint={t('sheet.languagesHint')}
            value={languages}
            onChangeText={setLanguages}
            editable={canEdit}
          />
          <DetailField field="appearance" model={model} canEdit={canEdit} update={update} multiline />
          <DetailField field="personality" model={model} canEdit={canEdit} update={update} multiline />
          <DetailField field="backstory" model={model} canEdit={canEdit} update={update} multiline />
        </View>
      </Section>

      <Section title={t('sheet.notes')}>
        <TextField
          label={t('sheet.notes')}
          value={notes}
          onChangeText={setNotes}
          editable={canEdit}
          multiline
          maxLength={20000}
          hint={t('sheet.autosaveHint')}
        />
      </Section>

      {canEdit ? (
        <Section title={t('sheet.rulesAdjustments')} caption={t('sheet.rulesAdjustmentsHint')}>
          <Card padding={spacing.md}>
            <View style={{ gap: spacing.md }}>
              <Stepper
                label={t('sheet.hpMaxBonus')}
                value={character.hpMaxBonus}
                onChange={(v) => update.mutate({ hp_max_bonus: v })}
                min={-99}
                max={999}
              />
              <Text variant="caption" color="textMuted">
                {t('sheet.hpMaxBonusHint')}
              </Text>
              <Stepper
                label={t('sheet.focusMax')}
                value={character.focusMax}
                onChange={(v) => update.mutate({ focus_max: v })}
                min={0}
                max={3}
                pips
              />
              <Stepper
                label={t('sheet.experience')}
                value={character.experience}
                onChange={(v) => update.mutate({ experience: v })}
                min={0}
                max={999}
                step={10}
              />
              {optionGroupsFor(character.classId).map((group) => (
                <View key={group} style={{ gap: 4 }}>
                  <Text variant="label">{t(`rules.optionGroups.${group}`)}</Text>
                  <View style={styles.chips}>
                    {optionsInGroup(group).map((o) => (
                      <Chip
                        key={o.id}
                        size="sm"
                        label={names.option(o.id)}
                        selected={character.details.options?.[group] === o.id}
                        onPress={() =>
                          update.mutate({
                            details: toJson({
                              ...character.details,
                              options: { ...character.details.options, [group]: o.id },
                            }),
                          })
                        }
                      />
                    ))}
                  </View>
                </View>
              ))}
              <Text variant="label">{t('wizard.manualScores')}</Text>
              <Text variant="caption" color="textMuted">
                {t('wizard.manualScoresHint')}
              </Text>
              {ABILITIES.map((a) => (
                <Stepper
                  key={a}
                  label={`${t(`rules.abilities.${a}.name`)} (${sheet.scores[a]})`}
                  value={character.boosts.manual?.[a] ?? 0}
                  min={-8}
                  max={12}
                  onChange={(v) =>
                    update.mutate({
                      ability_boosts: toJson({
                        ...character.boosts,
                        manual: { ...character.boosts.manual, [a]: v },
                      }),
                    })
                  }
                />
              ))}
              {sheet.classData?.spellcasting ? (
                <Segmented
                  label={t('sheet.tradition')}
                  value={
                    character.rankOverrides.tradition ??
                    character.details.tradition ??
                    sheet.spellcasting?.tradition ??
                    'arcane'
                  }
                  onChange={(tradition) =>
                    update.mutate({ rank_overrides: toJson({ ...character.rankOverrides, tradition }) })
                  }
                  options={TRADITIONS.map((tr) => ({ value: tr, label: t(`rules.traditions.${tr}`) }))}
                />
              ) : null}
              <Button
                variant="ghost"
                icon={advanced ? 'chevron-up' : 'chevron-down'}
                label={t('sheet.rankOverrides')}
                onPress={() => setAdvanced((a) => !a)}
              />
              {advanced
                ? OVERRIDE_KEYS.map((key) => {
                    const override = character.rankOverrides[key];
                    return (
                      <View key={key} style={{ gap: 4 }}>
                        <Text variant="label">{t(`sheet.overrideKeys.${key}`)}</Text>
                        <Segmented
                          label={
                            override === undefined
                              ? t('sheet.overrideAuto', {
                                  rank: t(`rules.ranks.${rankKey(autoRank(key))}.name`),
                                })
                              : t('sheet.overrideManual')
                          }
                          value={override === undefined ? 'auto' : String(override)}
                          onChange={(v) => setOverride(key, v === 'auto' ? null : (Number(v) as Rank))}
                          options={[
                            { value: 'auto', label: t('sheet.auto') },
                            ...([0, 1, 2, 3, 4] as Rank[]).map((r) => ({
                              value: String(r),
                              label: t(`rules.ranks.${rankKey(r)}.short`),
                            })),
                          ]}
                        />
                      </View>
                    );
                  })
                : null}
            </View>
          </Card>
        </Section>
      ) : null}

      {canEdit && onDelete ? (
        <Button
          variant="danger"
          icon="delete-forever-outline"
          label={t('sheet.deleteCharacter')}
          onPress={onDelete}
          fullWidth
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  kv: { flexDirection: 'row', alignItems: 'center', minHeight: 32, gap: 12 },
  flex: { flex: 1 },
});
