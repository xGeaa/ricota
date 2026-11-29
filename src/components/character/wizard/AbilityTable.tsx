import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui';
import type { AbilityScores } from '@/rules/abilities';
import { formatBonus } from '@/rules/sheet';
import { ABILITIES } from '@/rules/types';
import { useTheme } from '@/theme/ThemeProvider';

/** Six attribute tiles: modifier large, score small. */
export function AbilityTable({
  scores,
  mods,
  highlight,
}: {
  scores: AbilityScores;
  mods: AbilityScores;
  highlight?: string | null;
}) {
  const { t } = useTranslation();
  const { colors, radii, spacing } = useTheme();
  return (
    <View style={[styles.grid, { gap: spacing.sm }]}>
      {ABILITIES.map((a) => (
        <View
          key={a}
          accessible
          accessibilityLabel={`${t(`rules.abilities.${a}.name`)} ${formatBonus(mods[a])}, ${t('sheet.score')} ${scores[a]}`}
          style={[
            styles.tile,
            {
              backgroundColor: colors.surfaceRaised,
              borderColor: highlight === a ? colors.accent : colors.border,
              borderRadius: radii.md,
              padding: spacing.sm,
            },
          ]}>
          <Text variant="overline" color="textSubtle">
            {t(`rules.abilities.${a}.short`)}
          </Text>
          <Text variant="statSmall" color={mods[a] < 0 ? 'danger' : 'text'}>
            {formatBonus(mods[a])}
          </Text>
          <Text variant="caption" color="textMuted">
            {scores[a]}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' },
  tile: { width: '31%', minWidth: 90, alignItems: 'center', borderWidth: 1, flexGrow: 1 },
});
