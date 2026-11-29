import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Icon, Text, useMotionReduced } from '@/components/ui';
import { useConnection } from '@/stores/connection';
import { useTheme } from '@/theme/ThemeProvider';

/** Global notice while the device has no connection. */
export function OfflineBanner() {
  const { t } = useTranslation();
  const online = useConnection((s) => s.online);
  const { colors, radii, shadows } = useTheme();
  const insets = useSafeAreaInsets();
  const still = useMotionReduced();
  if (online) return null;
  return (
    <View pointerEvents="none" style={[styles.wrap, { bottom: insets.bottom + 72 }]}>
      <Animated.View
        entering={still ? undefined : FadeInDown}
        exiting={still ? undefined : FadeOutDown}
        accessibilityLiveRegion="assertive"
        accessibilityRole="alert"
        style={[
          styles.banner,
          shadows.md,
          { backgroundColor: colors.surfaceRaised, borderColor: colors.danger, borderRadius: radii.pill },
        ]}>
        <Icon name="wifi-off" size={18} color="danger" />
        <Text variant="label">{t('connection.offline')}</Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1,
  },
});
