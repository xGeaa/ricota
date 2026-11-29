import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import { useEffect } from 'react';

import { Text, useMotionReduced } from '@/components/ui';
import { aggregateStatus, useConnection } from '@/stores/connection';
import { useTheme } from '@/theme/ThemeProvider';

/** Small "live / reconnecting / offline" pill for realtime screens. */
export function ConnectionBadge() {
  const { t } = useTranslation();
  const { colors, radii } = useTheme();
  const status = useConnection((s) => aggregateStatus(s.online, s.channels));
  const still = useMotionReduced();
  const pulse = useSharedValue(1);

  useEffect(() => {
    if (still || status === 'live' || status === 'idle') {
      pulse.set(1);
      return;
    }
    pulse.set(withRepeat(withTiming(0.35, { duration: 700 }), -1, true));
  }, [status, still, pulse]);

  const dotStyle = useAnimatedStyle(() => ({ opacity: pulse.get() }));
  const color = status === 'live' ? colors.success : status === 'offline' ? colors.danger : colors.accent;
  const label = t(`connection.${status}`);

  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLabel={t('connection.label', { status: label })}
      style={[
        styles.pill,
        { borderColor: colors.border, backgroundColor: colors.surfaceRaised, borderRadius: radii.pill },
      ]}>
      <Animated.View style={[styles.dot, { backgroundColor: color }, dotStyle]} />
      <Text variant="caption" color="textMuted">
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
