import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useTheme } from '@/theme/ThemeProvider';

import { IconButton } from './IconButton';
import { Text } from './Text';

interface StepperProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  /** Renders pips instead of a number (hero points, focus points). */
  pips?: boolean;
  disabled?: boolean;
  compact?: boolean;
  /** The label is shown to the left by default; hide it when the caller already shows one. */
  hideLabel?: boolean;
}

export function Stepper({
  label,
  value,
  onChange,
  min = 0,
  max = 99,
  step = 1,
  pips,
  disabled,
  compact,
  hideLabel,
}: StepperProps) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const canDec = !disabled && value - step >= min;
  const canInc = !disabled && value + step <= max;

  return (
    <View
      style={[styles.row, { gap: compact ? spacing.xs : spacing.sm }]}
      accessible={false}
      accessibilityLabel={label}>
      {hideLabel ? null : (
        <Text
          variant="label"
          color="textMuted"
          style={styles.label}
          importantForAccessibility="no"
          accessibilityElementsHidden>
          {label}
        </Text>
      )}
      <IconButton
        icon="minus"
        label={t('a11y.decrease', { label })}
        onPress={() => canDec && onChange(value - step)}
        disabled={!canDec}
        variant="outlined"
        size={compact ? 40 : 48}
      />
      <View
        style={styles.value}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min, max, now: value }}
        accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'increment' && canInc) onChange(value + step);
          if (e.nativeEvent.actionName === 'decrement' && canDec) onChange(value - step);
        }}>
        {pips ? (
          <View style={styles.pips}>
            {Array.from({ length: max }, (_, i) => (
              <View
                key={i}
                style={[
                  styles.pip,
                  {
                    backgroundColor: i < value ? colors.accent : 'transparent',
                    borderColor: i < value ? colors.accent : colors.borderStrong,
                  },
                ]}
              />
            ))}
          </View>
        ) : (
          <Text variant="statSmall" align="center">
            {value}
          </Text>
        )}
      </View>
      <IconButton
        icon="plus"
        label={t('a11y.increase', { label })}
        onPress={() => canInc && onChange(value + step)}
        disabled={!canInc}
        variant="outlined"
        size={compact ? 40 : 48}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  label: { flex: 1 },
  value: { minWidth: 44, alignItems: 'center' },
  pips: { flexDirection: 'row', gap: 6 },
  pip: { width: 16, height: 16, borderRadius: 8, borderWidth: 2, transform: [{ rotate: '45deg' }] },
});
