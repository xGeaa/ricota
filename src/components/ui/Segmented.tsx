import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { Icon, type IconName } from './Icon';
import { PressableScale } from './PressableScale';
import { Text } from './Text';

interface SegmentedProps<T extends string> {
  label: string;
  options: { value: T; label: string; icon?: IconName }[];
  value: T;
  onChange: (value: T) => void;
}

/** Single-choice control rendered as joined pills (radio group semantics). */
export function Segmented<T extends string>({ label, options, value, onChange }: SegmentedProps<T>) {
  const { colors, radii, spacing } = useTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      <Text variant="label" color="textMuted">
        {label}
      </Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={[
          styles.row,
          { backgroundColor: colors.surfaceSunken, borderRadius: radii.md, borderColor: colors.border },
        ]}>
        {options.map((option) => {
          const active = option.value === value;
          return (
            <PressableScale
              key={option.value}
              onPress={() => onChange(option.value)}
              hapticKind="select"
              accessibilityRole="radio"
              accessibilityState={{ checked: active }}
              accessibilityLabel={option.label}
              style={[
                styles.option,
                {
                  borderRadius: radii.sm,
                  backgroundColor: active ? colors.accent : 'transparent',
                  minHeight: 44,
                },
              ]}>
              {option.icon ? (
                <Icon name={option.icon} size={18} color={active ? 'textOnAccent' : 'textMuted'} />
              ) : null}
              <Text variant="label" color={active ? 'textOnAccent' : 'textMuted'} numberOfLines={1}>
                {option.label}
              </Text>
            </PressableScale>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', padding: 4, gap: 4, borderWidth: 1 },
  option: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingHorizontal: 8,
  },
});
