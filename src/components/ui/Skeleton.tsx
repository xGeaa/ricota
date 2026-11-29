import { useEffect } from 'react';
import { View, type DimensionValue, type StyleProp, type ViewStyle } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';

import { useTheme } from '@/theme/ThemeProvider';

import { useMotionReduced } from './PressableScale';

interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}

export function Skeleton({ width = '100%', height = 16, radius, style }: SkeletonProps) {
  const { colors, radii } = useTheme();
  const still = useMotionReduced();
  const pulse = useSharedValue(0.45);

  useEffect(() => {
    if (still) return;
    pulse.set(withRepeat(withTiming(1, { duration: 850, easing: Easing.inOut(Easing.quad) }), -1, true));
  }, [still, pulse]);

  const animated = useAnimatedStyle(() => ({ opacity: pulse.get() }));

  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[
        { width, height, borderRadius: radius ?? radii.sm, backgroundColor: colors.surfaceRaised },
        animated,
        style,
      ]}
    />
  );
}

/** A card-shaped placeholder used by lists while loading. */
export function SkeletonCard({ lines = 2 }: { lines?: number }) {
  const { colors, radii, spacing } = useTheme();
  return (
    <View
      accessibilityRole="progressbar"
      style={{
        backgroundColor: colors.surface,
        borderColor: colors.border,
        borderWidth: 1,
        borderRadius: radii.lg,
        padding: spacing.lg,
        gap: spacing.sm,
      }}>
      <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
        <Skeleton width={44} height={44} radius={22} />
        <View style={{ flex: 1, gap: spacing.xs }}>
          <Skeleton width="60%" height={18} />
          <Skeleton width="35%" height={12} />
        </View>
      </View>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} width={i === lines - 1 ? '70%' : '100%'} height={10} />
      ))}
    </View>
  );
}
