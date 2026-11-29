import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import type { ThemeColors } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

interface StatBadgeProps {
  label: string;
  value: string | number;
  icon?: IconName;
  /** Small secondary line, e.g. "DC 19" or "+2 status". */
  sublabel?: string;
  tone?: keyof Pick<ThemeColors, 'accent' | 'danger' | 'info' | 'success' | 'arcane' | 'text'>;
  size?: 'sm' | 'md';
  /** Visual hint that a condition is modifying this value. */
  modified?: 'up' | 'down' | null;
  onPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

export function StatBadge({
  label,
  value,
  icon,
  sublabel,
  tone = 'accent',
  size = 'md',
  modified,
  onPress,
  accessibilityLabel,
  style,
}: StatBadgeProps) {
  const { colors, radii, spacing } = useTheme();
  const box: StyleProp<ViewStyle> = [
    styles.base,
    {
      backgroundColor: colors.surfaceRaised,
      borderColor: modified === 'down' ? colors.danger : modified === 'up' ? colors.success : colors.border,
      borderRadius: radii.md,
      paddingVertical: size === 'sm' ? spacing.xs : spacing.sm,
      paddingHorizontal: size === 'sm' ? spacing.sm : spacing.md,
      minWidth: size === 'sm' ? 64 : 84,
    },
    style,
  ];
  const spoken = accessibilityLabel ?? `${label} ${value}${sublabel ? `, ${sublabel}` : ''}`;

  const body = (
    <>
      <View style={styles.head}>
        {icon ? <Icon name={icon} size={14} color="textSubtle" /> : null}
        <Text variant="overline" color="textSubtle" uppercase numberOfLines={1}>
          {label}
        </Text>
      </View>
      <View style={styles.valueRow}>
        <Text variant={size === 'sm' ? 'statSmall' : 'stat'} color={modified === 'down' ? 'danger' : tone}>
          {value}
        </Text>
        {modified ? (
          <Icon
            name={modified === 'down' ? 'arrow-down-bold' : 'arrow-up-bold'}
            size={14}
            color={modified === 'down' ? 'danger' : 'success'}
          />
        ) : null}
      </View>
      {sublabel ? (
        <Text variant="caption" color="textMuted" numberOfLines={1}>
          {sublabel}
        </Text>
      ) : null}
    </>
  );

  if (onPress) {
    return (
      <PressableScale onPress={onPress} accessibilityRole="button" accessibilityLabel={spoken} style={box}>
        {body}
      </PressableScale>
    );
  }
  return (
    <View style={box} accessible accessibilityLabel={spoken}>
      {body}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { borderWidth: 1, alignItems: 'center' },
  head: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  valueRow: { flexDirection: 'row', alignItems: 'center', gap: 2 },
});
