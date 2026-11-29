import type { PropsWithChildren } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { Screen, Text, useMotionReduced } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

import { Logo } from './Logo';

interface AuthShellProps extends PropsWithChildren {
  title: string;
  subtitle?: string;
}

export function AuthShell({ title, subtitle, children }: AuthShellProps) {
  const { spacing } = useTheme();
  const still = useMotionReduced();
  return (
    <Screen edgeTop maxWidth={460} contentStyle={styles.content}>
      <Animated.View
        entering={still ? undefined : FadeInDown.duration(420)}
        style={[styles.brand, { gap: spacing.sm }]}>
        <Logo size={88} />
        <Text variant="hero" align="center">
          Ricota
        </Text>
      </Animated.View>
      <Animated.View
        entering={still ? undefined : FadeInDown.delay(80).duration(420)}
        style={{ gap: spacing.xs }}>
        <Text variant="title" align="center" accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text color="textMuted" align="center">
            {subtitle}
          </Text>
        ) : null}
      </Animated.View>
      <Animated.View
        entering={still ? undefined : FadeInDown.delay(160).duration(420)}
        style={{ gap: spacing.lg }}>
        {children}
      </Animated.View>
    </Screen>
  );
}

export function FormError({ message }: { message: string | null }) {
  const { colors, radii, spacing } = useTheme();
  if (!message) return null;
  return (
    <View
      accessibilityRole="alert"
      accessibilityLiveRegion="assertive"
      style={{ backgroundColor: colors.dangerSoft, borderRadius: radii.md, padding: spacing.md }}>
      <Text variant="label" color="danger">
        {message}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { justifyContent: 'center' },
  brand: { alignItems: 'center' },
});
