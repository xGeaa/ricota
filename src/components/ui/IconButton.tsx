import { StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import { touch, type ThemeColors } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';

interface IconButtonProps {
  icon: IconName;
  /** Mandatory: icon-only controls need a spoken label. */
  label: string;
  onPress?: () => void;
  size?: number;
  color?: keyof ThemeColors;
  variant?: 'plain' | 'filled' | 'outlined';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function IconButton({
  icon,
  label,
  onPress,
  size = touch.min,
  color = 'text',
  variant = 'plain',
  disabled,
  style,
  testID,
}: IconButtonProps) {
  const { colors } = useTheme();
  return (
    <PressableScale
      testID={testID}
      onPress={onPress}
      disabled={disabled}
      pressedScale={0.9}
      hapticKind="select"
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      style={[
        styles.base,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          opacity: disabled ? 0.45 : 1,
          backgroundColor: variant === 'filled' ? colors.surfaceRaised : 'transparent',
          borderWidth: variant === 'outlined' ? 1 : 0,
          borderColor: colors.borderStrong,
        },
        style,
      ]}>
      <Icon name={icon} size={Math.round(size * 0.48)} color={color} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center' },
});
