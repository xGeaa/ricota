import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Icon, Text, useMotionReduced } from '@/components/ui';
import { useAppUpdate } from '@/lib/appUpdate';
import { useTheme } from '@/theme/ThemeProvider';

/** "New version available" card (web), shown when a newer build is published. */
export function UpdateBanner() {
  const { t } = useTranslation();
  const { available, apply, later } = useAppUpdate();
  const { colors, radii, shadows, spacing } = useTheme();
  const insets = useSafeAreaInsets();
  const still = useMotionReduced();
  if (!available) return null;
  return (
    <View pointerEvents="box-none" style={[styles.wrap, { top: insets.top + 8 }]}>
      <Animated.View
        entering={still ? undefined : FadeInUp}
        exiting={still ? undefined : FadeOutUp}
        accessibilityLiveRegion="polite"
        accessibilityRole="alert"
        style={[
          styles.card,
          shadows.md,
          {
            backgroundColor: colors.surfaceRaised,
            borderColor: colors.accent,
            borderRadius: radii.lg,
            padding: spacing.md,
            gap: spacing.sm,
          },
        ]}>
        <View style={styles.row}>
          <Icon name="rocket-launch-outline" size={20} color="accentStrong" />
          <View style={{ flex: 1 }}>
            <Text variant="label">{t('update.title')}</Text>
            <Text variant="caption" color="textMuted">
              {t('update.message')}
            </Text>
          </View>
        </View>
        <View style={[styles.row, { justifyContent: 'flex-end' }]}>
          <Button variant="ghost" size="sm" label={t('update.later')} onPress={later} />
          <Button size="sm" icon="refresh" label={t('update.action')} onPress={apply} />
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 12, right: 12, alignItems: 'center' },
  card: { width: '100%', maxWidth: 480, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
});
