import { ActivityIndicator, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { touch, type ThemeColors } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'success';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  iconRight?: IconName;
  loading?: boolean;
  disabled?: boolean;
  fullWidth?: boolean;
  accessibilityHint?: string;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const HEIGHT: Record<ButtonSize, number> = { sm: 40, md: touch.min, lg: touch.comfortable };

export function Button({
  label,
  onPress,
  variant = 'primary',
  size = 'md',
  icon,
  iconRight,
  loading,
  disabled,
  fullWidth,
  accessibilityHint,
  accessibilityLabel,
  style,
  testID,
}: ButtonProps) {
  const { colors, radii, spacing } = useTheme();
  const inactive = disabled || loading;

  const palette: Record<ButtonVariant, { bg: string; fg: keyof ThemeColors; border: string }> = {
    primary: { bg: colors.accent, fg: 'textOnAccent', border: colors.accent },
    secondary: { bg: colors.surfaceRaised, fg: 'text', border: colors.borderStrong },
    ghost: { bg: 'transparent', fg: 'accentStrong', border: 'transparent' },
    danger: { bg: colors.danger, fg: 'textOnAccent', border: colors.danger },
    success: { bg: colors.success, fg: 'textOnAccent', border: colors.success },
  };
  const tone = palette[variant];

  return (
    <PressableScale
      testID={testID}
      onPress={onPress}
      disabled={inactive}
      hapticKind={variant === 'danger' ? 'warning' : 'tap'}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      hitSlop={size === 'sm' ? 4 : 0}
      style={[
        styles.base,
        {
          minHeight: HEIGHT[size],
          paddingHorizontal: size === 'lg' ? spacing.xxl : spacing.lg,
          backgroundColor: tone.bg,
          borderColor: tone.border,
          borderRadius: radii.md,
          opacity: inactive ? 0.55 : 1,
          alignSelf: fullWidth ? 'stretch' : 'auto',
        },
        style,
      ]}>
      <View style={styles.row}>
        {loading ? (
          <ActivityIndicator color={colors[tone.fg]} size="small" />
        ) : icon ? (
          <Icon name={icon} size={size === 'lg' ? 22 : 20} color={tone.fg} />
        ) : null}
        <Text variant={size === 'lg' ? 'bodyStrong' : 'label'} color={tone.fg} numberOfLines={1}>
          {label}
        </Text>
        {iconRight && !loading ? <Icon name={iconRight} size={20} color={tone.fg} /> : null}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
});
