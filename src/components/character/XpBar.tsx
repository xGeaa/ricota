import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ProgressBar, Text } from '@/components/ui';
import { XP_PER_LEVEL } from '@/rules/experience';
import { useTheme } from '@/theme/ThemeProvider';

/** Level plus experience towards the next one (out of 1000). */
export function XpBar({
  level,
  experience,
  compact,
}: {
  level: number;
  experience: number;
  compact?: boolean;
}) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      <View style={styles.row}>
        <Text variant={compact ? 'caption' : 'label'} color="accentStrong" style={styles.flex}>
          {t('xp.level', { level })}
        </Text>
        <Text variant="caption" color="textMuted">
          {level >= 20 ? t('xp.max') : t('xp.progress', { xp: experience, max: XP_PER_LEVEL })}
        </Text>
      </View>
      <ProgressBar
        value={level >= 20 ? XP_PER_LEVEL : experience}
        max={XP_PER_LEVEL}
        height={compact ? 4 : 8}
        color={colors.accent}
        accessibilityLabel={t('xp.a11y', { level, xp: experience, max: XP_PER_LEVEL })}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
});
