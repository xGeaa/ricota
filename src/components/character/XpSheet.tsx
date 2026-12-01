import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { useAwardXp } from '@/components/campaign/XpAward';
import { BottomSheet, Button, Chip, Stepper, Text, TextField } from '@/components/ui';
import type { useUpdateCharacter } from '@/features/characters/api';
import { haptic } from '@/lib/haptics';
import type { CharacterRow } from '@/rules/character';
import { applyXp, XP_PRESETS } from '@/rules/experience';
import { toast } from '@/stores/feedback';
import { useTheme } from '@/theme/ThemeProvider';

import { XpBar } from './XpBar';

/**
 * Experience and level editor. At a table only the GM opens it (and it goes
 * through award_xp); a character outside any table edits its own.
 */
export function XpSheet({
  row,
  visible,
  onClose,
  campaignId,
  update,
}: {
  row: CharacterRow;
  visible: boolean;
  onClose: () => void;
  /** Set when the GM edits a seated character. */
  campaignId?: string;
  update: ReturnType<typeof useUpdateCharacter>;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const award = useAwardXp(campaignId ?? '');
  const [amount, setAmount] = useState('');
  const value = Number(amount);
  const valid = Number.isInteger(value) && value !== 0 && value >= -1000 && value <= 10000;

  const give = (n: number) => {
    const after = applyXp(row.level, row.experience, n);
    const done = () => {
      haptic(after.level > row.level ? 'success' : 'select');
      toast(
        after.level > row.level
          ? t('xp.levelUpToast', { name: row.name, level: after.level })
          : t('xp.awarded', { amount: n, count: 1 }),
        { tone: 'success', icon: 'star-shooting-outline' },
      );
      setAmount('');
    };
    if (campaignId) award.mutate({ amount: n, characterIds: [row.id] }, { onSuccess: done });
    else update.mutate({ level: after.level, experience: after.experience }, { onSuccess: done });
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('xp.title')} subtitle={row.name}>
      <View style={{ gap: spacing.md }}>
        <XpBar level={row.level} experience={row.experience} />
        <Text variant="caption" color="textMuted">
          {t('xp.rule')}
        </Text>
        <View style={styles.chips}>
          {XP_PRESETS.map((n) => (
            <Chip key={n} tone="accent" label={`+${n}`} onPress={() => give(n)} />
          ))}
        </View>
        <View style={[styles.row, { gap: spacing.sm }]}>
          <View style={styles.flex}>
            <TextField
              label={t('xp.amount')}
              value={amount}
              onChangeText={(v) => setAmount(v.replace(/[^0-9-]/g, '').slice(0, 6))}
              keyboardType="numbers-and-punctuation"
              placeholder="-30 / 120"
            />
          </View>
          <Button icon="check" label={t('xp.apply')} disabled={!valid} onPress={() => give(value)} />
        </View>
        <Text variant="label" color="textMuted">
          {t('xp.direct')}
        </Text>
        <Stepper
          label={t('common.level')}
          value={row.level}
          min={1}
          max={20}
          onChange={(level) => update.mutate({ level })}
        />
        <Stepper
          label={t('xp.experience')}
          value={row.experience}
          min={0}
          max={999}
          step={10}
          onChange={(experience) => update.mutate({ experience })}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  flex: { flex: 1 },
});
