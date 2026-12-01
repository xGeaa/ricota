import { StyleSheet, Switch, View, Pressable } from 'react-native';

import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/ThemeProvider';

import { Icon, type IconName } from './Icon';
import { Text } from './Text';

interface ToggleProps {
  label: string;
  description?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  icon?: IconName;
  disabled?: boolean;
}

export function Toggle({ label, description, value, onChange, icon, disabled }: ToggleProps) {
  const { colors, spacing } = useTheme();
  return (
    // The whole row toggles (bigger touch target); screen readers use the switch.
    <Pressable
      accessible={false}
      disabled={disabled}
      onPress={() => {
        haptic('select');
        onChange(!value);
      }}
      style={[styles.row, { gap: spacing.md, minHeight: 48 }]}>
      {icon ? <Icon name={icon} color="textMuted" /> : null}
      <View style={styles.text}>
        <Text variant="bodyStrong">{label}</Text>
        {description ? (
          <Text variant="caption" color="textMuted">
            {description}
          </Text>
        ) : null}
      </View>
      <Switch
        value={value}
        disabled={disabled}
        onValueChange={(v) => {
          haptic('select');
          onChange(v);
        }}
        accessibilityLabel={label}
        accessibilityHint={description}
        trackColor={{ false: colors.borderStrong, true: colors.accent }}
        thumbColor={colors.surfaceRaised}
        ios_backgroundColor={colors.borderStrong}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  text: { flex: 1, gap: 2 },
});
