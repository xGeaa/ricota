import * as WebBrowser from 'expo-web-browser';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  BottomSheet,
  Button,
  Chip,
  Icon,
  PressableScale,
  Section,
  Stepper,
  Text,
  TextField,
  type IconName,
} from '@/components/ui';
import { aonConditionUrl, CONDITIONS, conditionById, type ConditionGroup } from '@/rules/data/conditions';
import type { ActiveCondition } from '@/rules/sheet';
import { useTheme } from '@/theme/ThemeProvider';

export interface ConditionChange {
  condition: string;
  value?: number;
  duration?: number;
}

interface ConditionsBarProps {
  active: ActiveCondition[];
  editable: boolean;
  onSet: (change: ConditionChange) => void;
  onRemove: (condition: string) => void;
  title?: string;
}

const GROUP_ORDER: ConditionGroup[] = ['combat', 'mind', 'body', 'senses', 'detection', 'other'];

/** Active conditions as chips + add/edit sheets. Implied ones are shown dimmed. */
export function ConditionsBar({ active, editable, onSet, onRemove, title }: ConditionsBarProps) {
  const { t } = useTranslation();
  const [picker, setPicker] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const editingEntry = active.find((c) => c.id === editing && !c.implied);

  return (
    <Section
      title={title ?? t('sheet.conditions')}
      action={
        editable ? (
          <Button
            size="sm"
            variant="ghost"
            icon="plus"
            label={t('common.add')}
            onPress={() => setPicker(true)}
          />
        ) : null
      }>
      {active.length === 0 ? (
        <Text variant="caption" color="textSubtle">
          {t('sheet.noConditions')}
        </Text>
      ) : (
        <View style={styles.chips}>
          {active.map((c) => (
            <Chip
              key={c.id}
              tone={c.implied ? 'neutral' : 'danger'}
              icon={(conditionById(c.id)?.icon as IconName | undefined) ?? 'alert-circle-outline'}
              label={
                t(`rules.conditions.${c.id}.name`) +
                (c.duration ? ` · ${t('sheet.roundsShort', { count: c.duration })}` : '')
              }
              value={c.value}
              onPress={() => setEditing(c.id)}
              accessibilityHint={c.implied ? t('sheet.impliedCondition') : t('sheet.conditionHint')}
            />
          ))}
        </View>
      )}
      <ConditionPicker
        visible={picker}
        onClose={() => setPicker(false)}
        activeIds={active.filter((c) => !c.implied).map((c) => c.id)}
        onPick={(id) => {
          setPicker(false);
          const def = conditionById(id);
          if (def?.valued) setEditing(id);
          else onSet({ condition: id });
        }}
      />
      <ConditionDetail
        id={editing}
        entry={editingEntry ?? null}
        implied={!!active.find((c) => c.id === editing)?.implied}
        editable={editable}
        onClose={() => setEditing(null)}
        onSave={(change) => {
          onSet(change);
          setEditing(null);
        }}
        onRemove={(id) => {
          onRemove(id);
          setEditing(null);
        }}
      />
    </Section>
  );
}

function ConditionPicker({
  visible,
  onClose,
  activeIds,
  onPick,
}: {
  visible: boolean;
  onClose: () => void;
  activeIds: string[];
  onPick: (id: string) => void;
}) {
  const { t } = useTranslation();
  const { colors, radii, spacing } = useTheme();
  const [query, setQuery] = useState('');
  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GROUP_ORDER.map((g) => ({
      group: g,
      items: CONDITIONS.filter(
        (c) => c.group === g && (!q || t(`rules.conditions.${c.id}.name`).toLowerCase().includes(q)),
      ),
    })).filter((g) => g.items.length > 0);
  }, [query, t]);

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('sheet.addCondition')}>
      <TextField
        label={t('common.search')}
        icon="magnify"
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
      />
      {groups.map(({ group, items }) => (
        <Section key={group} title={t(`rules.conditionGroups.${group}`)}>
          <View style={{ gap: spacing.xs }}>
            {items.map((c) => {
              const active = activeIds.includes(c.id);
              return (
                <PressableScale
                  key={c.id}
                  onPress={() => onPick(c.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${t(`rules.conditions.${c.id}.name`)}. ${t(`rules.conditions.${c.id}.summary`)}`}
                  style={[
                    styles.pickRow,
                    {
                      borderRadius: radii.md,
                      backgroundColor: active ? colors.dangerSoft : colors.surface,
                      padding: spacing.md,
                      gap: spacing.md,
                    },
                  ]}>
                  <Icon name={c.icon as IconName} color={active ? 'danger' : 'accentStrong'} />
                  <View style={styles.flex}>
                    <Text variant="bodyStrong">{t(`rules.conditions.${c.id}.name`)}</Text>
                    <Text variant="caption" color="textMuted" numberOfLines={2}>
                      {t(`rules.conditions.${c.id}.summary`)}
                    </Text>
                  </View>
                  {c.valued ? <Chip size="sm" label="X" /> : null}
                </PressableScale>
              );
            })}
          </View>
        </Section>
      ))}
    </BottomSheet>
  );
}

function ConditionDetail({
  id,
  entry,
  implied,
  editable,
  onClose,
  onSave,
  onRemove,
}: {
  id: string | null;
  entry: ActiveCondition | null;
  implied: boolean;
  editable: boolean;
  onClose: () => void;
  onSave: (change: ConditionChange) => void;
  onRemove: (id: string) => void;
}) {
  const { t } = useTranslation();
  const def = id ? conditionById(id) : undefined;
  const [value, setValue] = useState<number>(entry?.value ?? 1);
  const [duration, setDuration] = useState<number>(entry?.duration ?? 0);
  const [lastId, setLastId] = useState<string | null>(null);

  if (id !== lastId) {
    setLastId(id);
    setValue(entry?.value ?? 1);
    setDuration(entry?.duration ?? 0);
  }

  if (!id || !def) return null;
  const canEdit = editable && !implied;

  return (
    <BottomSheet
      visible={!!id}
      onClose={onClose}
      title={t(`rules.conditions.${id}.name`)}
      subtitle={implied ? t('sheet.impliedCondition') : undefined}
      footer={
        canEdit ? (
          <>
            {entry ? (
              <Button
                variant="danger"
                icon="delete-outline"
                label={t('common.remove')}
                onPress={() => onRemove(id)}
              />
            ) : null}
            <Button
              style={styles.flex}
              icon="check"
              label={entry ? t('common.save') : t('common.add')}
              onPress={() =>
                onSave({
                  condition: id,
                  value: def.valued ? value : undefined,
                  duration: duration || undefined,
                })
              }
            />
          </>
        ) : undefined
      }>
      <Text color="textMuted">{t(`rules.conditions.${id}.summary`)}</Text>
      {def.endOfTurnDecrement ? (
        <Text variant="caption" color="accentStrong">
          {t('sheet.autoDecrement')}
        </Text>
      ) : null}
      {canEdit && def.valued ? (
        <Stepper
          label={t('sheet.conditionValue')}
          value={value}
          onChange={setValue}
          min={1}
          max={def.maxValue ?? 9}
        />
      ) : null}
      {canEdit ? (
        <View style={{ gap: 4 }}>
          <Text variant="label" color="textMuted">
            {t('sheet.duration')}
          </Text>
          <Stepper label={t('sheet.duration')} value={duration} onChange={setDuration} min={0} max={100} />
          <Text variant="caption" color="textSubtle">
            {duration ? t('sheet.durationRounds', { count: duration }) : t('sheet.durationNone')}
          </Text>
        </View>
      ) : null}
      <Button
        variant="ghost"
        icon="open-in-new"
        label={t('sheet.readOnAon')}
        onPress={() => void WebBrowser.openBrowserAsync(aonConditionUrl(id))}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pickRow: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
});
