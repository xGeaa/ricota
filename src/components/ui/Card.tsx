import { useEffect, type PropsWithChildren } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';

import { PressableScale, useMotionReduced } from './PressableScale';

export interface CardProps extends PropsWithChildren {
  onPress?: () => void;
  onLongPress?: () => void;
  tone?: 'default' | 'accent' | 'danger' | 'sunken';
  padding?: number;
  /** Changing this value plays a short golden flash (used for realtime updates). */
  flashKey?: string | number | null;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
  accessibilityHint?: string;
  testID?: string;
}

export function Card({
  children,
  onPress,
  onLongPress,
  tone = 'default',
  padding,
  flashKey,
  style,
  accessibilityLabel,
  accessibilityHint,
  testID,
}: CardProps) {
  const { colors, radii, spacing, shadows } = useTheme();
  const still = useMotionReduced();
  const flash = useSharedValue(0);

  useEffect(() => {
    if (flashKey === undefined || flashKey === null) return;
    flash.set(
      withSequence(
        withTiming(1, { duration: still ? 0 : 160 }),
        withTiming(0, { duration: still ? 400 : 900 }),
      ),
    );
  }, [flashKey, flash, still]);

  const flashStyle = useAnimatedStyle(() => ({ opacity: flash.get() }));

  const border = tone === 'accent' ? colors.accent : tone === 'danger' ? colors.danger : colors.border;
  const background = tone === 'sunken' ? colors.surfaceSunken : colors.surface;

  const surface: StyleProp<ViewStyle> = [
    styles.base,
    {
      backgroundColor: background,
      borderColor: border,
      borderRadius: radii.lg,
      padding: padding ?? spacing.lg,
    },
    tone === 'sunken' ? null : shadows.sm,
    style,
  ];

  const overlay = (
    <Animated.View
      pointerEvents="none"
      style={[
        StyleSheet.absoluteFill,
        { backgroundColor: colors.highlight, borderRadius: radii.lg },
        flashStyle,
      ]}
    />
  );

  if (onPress || onLongPress) {
    return (
      <PressableScale
        testID={testID}
        onPress={onPress}
        onLongPress={onLongPress}
        pressedScale={0.985}
        accessibilityRole="button"
        accessibilityLabel={accessibilityLabel}
        accessibilityHint={accessibilityHint}
        style={surface}>
        {children}
        {overlay}
      </PressableScale>
    );
  }
  return (
    <View testID={testID} style={surface} accessibilityLabel={accessibilityLabel}>
      {children}
      {overlay}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderWidth: 1 },
});
