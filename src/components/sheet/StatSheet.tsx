import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useState } from 'react';

import { QuickRoll } from '@/components/dice/QuickRoll';
import { BottomSheet, Button, Chip, Divider, PressableScale, Text } from '@/components/ui';
import { checkExpression } from '@/rules/dice';
import { rankKey } from '@/rules/proficiency';
import { formatBonus, type Statistic } from '@/rules/sheet';
import { useTheme } from '@/theme/ThemeProvider';

export interface StatTarget {
  label: string;
  stat: Statistic;
  /** Show as a DC (10 + total) instead of a roll. */
  dc?: boolean;
  /** Custom roll (damage), overrides the check expression. */
  expression?: string;
}

/** Breakdown of a statistic with an inline roller. */
export function StatSheet({
  target,
  onClose,
  campaignId,
  characterId,
  isGm,
}: {
  target: StatTarget | null;
  onClose: () => void;
  campaignId?: string;
  characterId?: string;
  isGm?: boolean;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [showBreakdown, setShowBreakdown] = useState(false);
  if (!target) return null;
  const { stat } = target;
  const rows: [string, number][] = [];
  if (target.dc) rows.push([t('sheet.base'), 10]);
  if (stat.ability) rows.push([t(`rules.abilities.${stat.ability}.name`), stat.abilityMod]);
  if (stat.proficiency) rows.push([t(`rules.ranks.${rankKey(stat.rank)}.name`), stat.proficiency]);
  if (stat.item) rows.push([t('sheet.itemBonus'), stat.item]);
  for (const m of stat.modifiers) {
    rows.push([
      `${t(`rules.conditions.${m.source}.name`, { defaultValue: t(`sheet.modSource.${m.source}`, { defaultValue: m.source }) })} (${t(`sheet.modType.${m.type}`)})`,
      m.value,
    ]);
  }
  const value = target.dc ? 10 + stat.total : stat.total;

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={target.label}
      subtitle={target.dc ? t('sheet.dcValue', { value }) : formatBonus(value)}>
      {!target.dc ? (
        <QuickRoll
          key={`${target.label}-${value}`}
          label={target.label}
          expression={target.expression ?? checkExpression(stat.total)}
          campaignId={campaignId}
          characterId={characterId}
          isGm={isGm}
          withDc={!target.expression}
        />
      ) : null}
      {target.dc || showBreakdown ? (
        <View style={{ gap: spacing.xs, marginTop: spacing.md }}>
          {rows.map(([label, v], i) => (
            <View key={`${label}-${i}`} style={styles.row}>
              <Text color="textMuted" style={styles.flex}>
                {label}
              </Text>
              <Text variant="mono" color={v < 0 ? 'danger' : 'text'}>
                {formatBonus(v)}
              </Text>
            </View>
          ))}
          <Divider />
          <View style={styles.row}>
            <Text variant="bodyStrong" style={styles.flex}>
              {t('sheet.total')}
            </Text>
            <Text variant="statSmall">{target.dc ? value : formatBonus(value)}</Text>
          </View>
        </View>
      ) : (
        <Button
          variant="ghost"
          icon="calculator-variant-outline"
          label={t('sheet.showBreakdown')}
          onPress={() => setShowBreakdown(true)}
        />
      )}
    </BottomSheet>
  );
}

interface StatRowProps {
  label: string;
  stat: Statistic;
  sublabel?: string;
  onPress: () => void;
}

/** Skill-style row: name, rank chip and total; tap for breakdown/roll. */
export function StatRow({ label, stat, sublabel, onPress }: StatRowProps) {
  const { t } = useTranslation();
  const { colors, spacing, radii } = useTheme();
  const modified = stat.modifiers.some((m) => m.value < 0)
    ? 'down'
    : stat.modifiers.some((m) => m.value > 0)
      ? 'up'
      : null;
  return (
    <PressableScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${formatBonus(stat.total)}, ${t(`rules.ranks.${rankKey(stat.rank)}.name`)}`}
      accessibilityHint={t('sheet.rollHint')}
      style={[
        styles.statRow,
        {
          borderRadius: radii.md,
          paddingHorizontal: spacing.md,
          minHeight: 52,
          backgroundColor: colors.surface,
        },
      ]}>
      <View style={styles.flex}>
        <Text variant="bodyStrong" numberOfLines={1}>
          {label}
        </Text>
        {sublabel ? (
          <Text variant="caption" color="textSubtle">
            {sublabel}
          </Text>
        ) : null}
      </View>
      <Chip
        size="sm"
        tone={stat.rank >= 3 ? 'accent' : stat.rank >= 1 ? 'info' : 'neutral'}
        label={t(`rules.ranks.${rankKey(stat.rank)}.short`)}
      />
      <Text variant="statSmall" style={styles.total} color={modified === 'down' ? 'danger' : 'text'}>
        {formatBonus(stat.total)}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 28 },
  flex: { flex: 1 },
  statRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  total: { minWidth: 48, textAlign: 'right' },
});
