import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import Svg, { Circle, Path } from 'react-native-svg';

import { useTheme } from '@/theme/ThemeProvider';

import { Button, type ButtonProps } from './Button';
import { Icon, type IconName } from './Icon';
import { useMotionReduced } from './PressableScale';
import { Text } from './Text';

interface EmptyStateProps {
  icon: IconName;
  title: string;
  message?: string;
  action?: Pick<ButtonProps, 'label' | 'onPress' | 'icon'>;
  secondaryAction?: Pick<ButtonProps, 'label' | 'onPress' | 'icon'>;
  tone?: 'default' | 'danger';
}

/** Illustrated empty / error state: an icon set inside a candle-lit seal. */
export function EmptyState({
  icon,
  title,
  message,
  action,
  secondaryAction,
  tone = 'default',
}: EmptyStateProps) {
  const { colors, spacing } = useTheme();
  const still = useMotionReduced();
  const accent = tone === 'danger' ? colors.danger : colors.accent;

  return (
    <Animated.View
      entering={still ? undefined : FadeIn.duration(260)}
      style={[styles.wrap, { padding: spacing.xxl, gap: spacing.md }]}>
      <View style={styles.art} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Svg width={132} height={132} viewBox="0 0 132 132">
          <Circle cx={66} cy={66} r={60} fill={colors.surfaceRaised} stroke={colors.border} strokeWidth={2} />
          <Circle
            cx={66}
            cy={66}
            r={48}
            fill="none"
            stroke={accent}
            strokeOpacity={0.35}
            strokeWidth={1.5}
            strokeDasharray="4 6"
          />
          <Path d="M22 96 Q66 118 110 96" stroke={accent} strokeOpacity={0.25} strokeWidth={2} fill="none" />
          <Path
            d="M30 40 l4 -8 l4 8 M94 30 l3 -6 l3 6"
            stroke={accent}
            strokeOpacity={0.5}
            strokeWidth={1.5}
            fill="none"
          />
        </Svg>
        <View style={StyleSheet.absoluteFill}>
          <View style={styles.iconCenter}>
            <Icon name={icon} size={46} rawColor={accent} />
          </View>
        </View>
      </View>
      <Text variant="heading" align="center" accessibilityRole="header">
        {title}
      </Text>
      {message ? (
        <Text variant="body" color="textMuted" align="center" style={styles.message}>
          {message}
        </Text>
      ) : null}
      {action || secondaryAction ? (
        <View style={[styles.actions, { gap: spacing.sm }]}>
          {action ? <Button {...action} /> : null}
          {secondaryAction ? <Button variant="ghost" {...secondaryAction} /> : null}
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center', flexGrow: 1 },
  art: { width: 132, height: 132 },
  iconCenter: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  message: { maxWidth: 360 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', marginTop: 4 },
});
