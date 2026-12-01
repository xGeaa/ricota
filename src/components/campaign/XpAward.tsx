import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Chip, Text, TextField } from '@/components/ui';
import { campaignKeys } from '@/features/campaigns/api';
import { characterKeys } from '@/features/characters/api';
import { haptic } from '@/lib/haptics';
import { unwrap } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import type { CharacterRow } from '@/rules/character';
import { XP_PRESETS } from '@/rules/experience';
import { toast } from '@/stores/feedback';
import { useTheme } from '@/theme/ThemeProvider';

/** Gives XP through the award_xp RPC (GM only); levels follow automatically. */
export function useAwardXp(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ amount, characterIds }: { amount: number; characterIds?: string[] }) =>
      unwrap(
        await supabase.rpc('award_xp', {
          p_campaign_id: campaignId,
          p_amount: amount,
          ...(characterIds ? { p_character_ids: characterIds } : {}),
        }),
      ),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: campaignKeys.members(campaignId) });
      void qc.invalidateQueries({ queryKey: characterKeys.all });
    },
  });
}

/** GM card on the table tab: give experience to the whole party at once. */
export function XpAward({ campaignId, party }: { campaignId: string; party: CharacterRow[] }) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const award = useAwardXp(campaignId);
  const [amount, setAmount] = useState('');
  const [chosen, setChosen] = useState<string[]>([]);
  const value = Number(amount);
  const valid = Number.isInteger(value) && value !== 0 && value >= -1000 && value <= 10000;

  const give = () =>
    award.mutate(
      { amount: value, characterIds: chosen.length ? chosen : undefined },
      {
        onSuccess: (rows) => {
          haptic('success');
          const ups = rows.filter((r) => party.find((p) => p.id === r.character_id && p.level < r.level));
          toast(
            ups.length
              ? t('xp.awardedLevelUp', { amount: value, names: ups.map((r) => r.name).join(', ') })
              : t('xp.awarded', { amount: value, count: rows.length }),
            { tone: 'success', icon: 'star-shooting-outline', durationMs: 4500 },
          );
          setAmount('');
        },
        onError: () => toast(t('errors.saveFailed'), { tone: 'danger' }),
      },
    );

  return (
    <Card tone="sunken">
      <View style={{ gap: spacing.sm }}>
        <Text variant="subheading">{t('xp.awardTitle')}</Text>
        <Text variant="caption" color="textMuted">
          {t('xp.awardHint')}
        </Text>
        <View style={styles.chips}>
          {party.map((c) => (
            <Chip
              key={c.id}
              size="sm"
              label={c.name}
              selected={chosen.includes(c.id)}
              onPress={() =>
                setChosen(chosen.includes(c.id) ? chosen.filter((x) => x !== c.id) : [...chosen, c.id])
              }
            />
          ))}
        </View>
        <View style={styles.chips}>
          {XP_PRESETS.map((n) => (
            <Chip
              key={n}
              size="sm"
              tone="accent"
              label={`+${n}`}
              selected={value === n}
              onPress={() => setAmount(String(n))}
            />
          ))}
        </View>
        <View style={[styles.row, { gap: spacing.sm }]}>
          <View style={styles.flex}>
            <TextField
              label={t('xp.amount')}
              value={amount}
              onChangeText={(v) => setAmount(v.replace(/[^0-9-]/g, '').slice(0, 6))}
              keyboardType="numbers-and-punctuation"
              placeholder="30"
            />
          </View>
          <Button
            icon="star-plus-outline"
            label={chosen.length ? t('xp.giveSome', { count: chosen.length }) : t('xp.giveAll')}
            disabled={!valid}
            loading={award.isPending}
            onPress={give}
            testID="award-xp"
          />
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  row: { flexDirection: 'row', alignItems: 'flex-end' },
  flex: { flex: 1 },
});
