import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card, Chip, Text } from '@/components/ui';
import { sheetModelOf } from '@/features/characters/useSheet';
import type { CharacterRow } from '@/rules/character';
import { useFlashKey } from '@/stores/flash';
import { useTheme } from '@/theme/ThemeProvider';

import { ClassEmblem } from './ClassEmblem';
import { HpBar } from './HpBar';
import { ruleNames } from '@/i18n/names';

interface CharacterCardProps {
  row: CharacterRow;
  seatedIn?: string | null;
  onPress?: () => void;
  selected?: boolean;
  disabledReason?: string | null;
}

export function CharacterCard({ row, seatedIn, onPress, selected, disabledReason }: CharacterCardProps) {
  const { t } = useTranslation();
  const names = ruleNames(t);
  const { spacing } = useTheme();
  const flashKey = useFlashKey(row.id);
  const { sheet } = sheetModelOf(row);
  const subtitle = [
    names.ancestry(row.ancestry_id),
    t(`rules.classes.${row.class_id}.name`, { defaultValue: row.class_id }),
    t('common.levelShort', { level: row.level }),
  ].join(' · ');

  return (
    <Card
      onPress={disabledReason ? undefined : onPress}
      tone={selected ? 'accent' : 'default'}
      flashKey={flashKey}
      accessibilityLabel={`${row.name}, ${subtitle}${seatedIn ? `, ${t('characters.seatedIn', { campaign: seatedIn })}` : ''}`}
      accessibilityHint={disabledReason ?? undefined}
      style={disabledReason ? styles.disabled : undefined}>
      <View style={[styles.row, { gap: spacing.md }]}>
        <ClassEmblem classId={row.class_id} level={row.level} />
        <View style={styles.body}>
          <Text variant="heading" numberOfLines={1}>
            {row.name}
          </Text>
          <Text variant="caption" color="textMuted" numberOfLines={1}>
            {subtitle}
          </Text>
        </View>
      </View>
      <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
        <HpBar current={row.hp_current} max={sheet.hp.max} temp={row.hp_temp} dying={row.dying} compact />
        <View style={styles.chips}>
          {seatedIn ? <Chip size="sm" tone="accent" icon="castle" label={seatedIn} /> : null}
          {disabledReason ? (
            <Chip size="sm" tone="neutral" icon="lock-outline" label={disabledReason} />
          ) : null}
          {sheet.conditions
            .filter((c) => !c.implied)
            .slice(0, 3)
            .map((c) => (
              <Chip
                key={c.id}
                size="sm"
                tone="danger"
                label={t(`rules.conditions.${c.id}.name`)}
                value={c.value}
              />
            ))}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  body: { flex: 1, gap: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  disabled: { opacity: 0.6 },
});
