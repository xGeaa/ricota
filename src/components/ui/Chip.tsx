import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';
import type { ThemeColors } from '@/theme/tokens';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

export type ChipTone = 'neutral' | 'accent' | 'danger' | 'success' | 'info' | 'arcane';

interface ChipProps {
  label: string;
  tone?: ChipTone;
  icon?: IconName;
  /** Numeric value for valued conditions ("frightened 2"). */
  value?: number | null;
  selected?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  onRemove?: () => void;
  removeLabel?: string;
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}

const TONES: Record<ChipTone, { fg: keyof ThemeColors; bg: keyof ThemeColors }> = {
  neutral: { fg: 'textMuted', bg: 'surfaceRaised' },
  accent: { fg: 'accentStrong', bg: 'accentSoft' },
  danger: { fg: 'danger', bg: 'dangerSoft' },
  success: { fg: 'success', bg: 'successSoft' },
  info: { fg: 'info', bg: 'infoSoft' },
  arcane: { fg: 'arcane', bg: 'arcaneSoft' },
};

export function Chip({
  label,
  tone = 'neutral',
  icon,
  value,
  selected,
  onPress,
  onLongPress,
  onRemove,
  removeLabel,
  size = 'md',
  style,
  accessibilityHint,
}: ChipProps) {
  const { colors, radii } = useTheme();
  const palette = TONES[selected ? 'accent' : tone];
  const height = size === 'sm' ? 32 : 40;
  const spoken = value ? `${label} ${value}` : label;

  const content = (
    <>
      {icon ? <Icon name={icon} size={size === 'sm' ? 15 : 18} color={palette.fg} /> : null}
      <Text variant={size === 'sm' ? 'caption' : 'label'} color={palette.fg} numberOfLines={1}>
        {label}
      </Text>
      {value ? (
        <View style={[styles.value, { backgroundColor: colors[palette.fg] }]}>
          <Text variant="caption" color="textOnAccent" style={styles.valueText}>
            {value}
          </Text>
        </View>
      ) : null}
      {onRemove ? (
        <PressableScale
          onPress={onRemove}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel={removeLabel ?? `${spoken} ✕`}
          style={styles.remove}>
          <Icon name="close" size={16} color={palette.fg} />
        </PressableScale>
      ) : null}
    </>
  );

  const box: StyleProp<ViewStyle> = [
    styles.base,
    {
      minHeight: height,
      borderRadius: radii.pill,
      backgroundColor: colors[palette.bg],
      borderColor: selected ? colors.accent : 'transparent',
    },
    style,
  ];

  if (onPress || onLongPress) {
    return (
      <PressableScale
        onPress={onPress}
        onLongPress={onLongPress}
        hapticKind="select"
        accessibilityRole={selected === undefined ? 'button' : 'togglebutton'}
        accessibilityState={selected === undefined ? undefined : { checked: selected }}
        accessibilityLabel={spoken}
        accessibilityHint={accessibilityHint}
        hitSlop={size === 'sm' ? 8 : 4}
        style={box}>
        {content}
      </PressableScale>
    );
  }
  return (
    <View style={box} accessible accessibilityLabel={spoken}>
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  value: {
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 5,
  },
  valueText: { fontWeight: '700', lineHeight: 16 },
  remove: { marginLeft: 2, padding: 2 },
});
