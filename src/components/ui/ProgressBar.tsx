import { useEffect, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';
import { motion } from '@/theme/tokens';

import { useMotionReduced } from './PressableScale';

interface ProgressBarProps {
  value: number;
  max: number;
  /** Extra segment drawn after the main fill (temporary HP). */
  extra?: number;
  /** Color the fill by remaining ratio (green → amber → red). */
  health?: boolean;
  color?: string;
  height?: number;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function ProgressBar({
  value,
  max,
  extra = 0,
  health,
  color,
  height = 10,
  accessibilityLabel,
  style,
}: ProgressBarProps) {
  const { colors, radii } = useTheme();
  const still = useMotionReduced();
  const [width, setWidth] = useState(0);
  const safeMax = Math.max(1, max);
  const ratio = Math.min(1, Math.max(0, value / safeMax));
  const extraRatio = Math.min(1 - ratio, Math.max(0, extra / safeMax));

  const fill = useSharedValue(ratio);
  const extraFill = useSharedValue(extraRatio);

  useEffect(() => {
    fill.set(still ? withTiming(ratio, { duration: 0 }) : withSpring(ratio, motion.springSoft));
    extraFill.set(
      still ? withTiming(extraRatio, { duration: 0 }) : withSpring(extraRatio, motion.springSoft),
    );
  }, [ratio, extraRatio, still, fill, extraFill]);

  const fillStyle = useAnimatedStyle(() => ({ width: fill.get() * width }));
  const extraStyle = useAnimatedStyle(() => ({
    width: extraFill.get() * width,
    left: fill.get() * width,
  }));

  const tint =
    color ??
    (health ? (ratio > 0.5 ? colors.hpHigh : ratio > 0.25 ? colors.hpMid : colors.hpLow) : colors.accent);

  return (
    <View
      onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ min: 0, max: safeMax, now: Math.round(value) }}
      style={[
        styles.track,
        { height, borderRadius: radii.pill, backgroundColor: colors.surfaceSunken },
        style,
      ]}>
      <Animated.View style={[styles.fill, { backgroundColor: tint, borderRadius: radii.pill }, fillStyle]} />
      {extra > 0 ? (
        <Animated.View
          style={[
            styles.fill,
            styles.extra,
            { backgroundColor: colors.hpTemp, borderRadius: radii.pill },
            extraStyle,
          ]}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  track: { width: '100%', overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, bottom: 0, left: 0 },
  extra: { opacity: 0.85 },
});
