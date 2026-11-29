import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Chip, Text } from '@/components/ui';
import { ABILITIES, type Ability } from '@/rules/types';

interface AbilityPickerProps {
  label: string;
  hint?: string;
  value: Ability[];
  max: number;
  onChange: (value: Ability[]) => void;
  /** Abilities that cannot be chosen here (already boosted by the same source). */
  excluded?: readonly Ability[];
  /** Restrict to these abilities. */
  allowed?: readonly Ability[];
}

export function AbilityPicker({
  label,
  hint,
  value,
  max,
  onChange,
  excluded = [],
  allowed,
}: AbilityPickerProps) {
  const { t } = useTranslation();
  const options = allowed ?? ABILITIES;
  return (
    <View style={styles.wrap}>
      <View style={styles.header}>
        <Text variant="label" color="textMuted" style={styles.flex}>
          {label}
        </Text>
        <Text variant="caption" color={value.length === max ? 'success' : 'accentStrong'}>
          {t('wizard.picked', { count: value.length, max })}
        </Text>
      </View>
      {hint ? (
        <Text variant="caption" color="textSubtle">
          {hint}
        </Text>
      ) : null}
      <View style={styles.chips}>
        {options.map((a) => {
          const selected = value.includes(a);
          const blocked = excluded.includes(a) || (!selected && value.length >= max && max > 1);
          return (
            <Chip
              key={a}
              label={t(`rules.abilities.${a}.short`)}
              selected={selected}
              accessibilityHint={t(`rules.abilities.${a}.name`)}
              onPress={() => {
                if (selected) onChange(value.filter((v) => v !== a));
                else if (max === 1) onChange([a]);
                else if (!blocked) onChange([...value, a]);
              }}
              style={blocked && !selected ? styles.blocked : undefined}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  header: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  blocked: { opacity: 0.4 },
});
