import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Chip, Text, TextField, useMotionReduced } from '@/components/ui';
import { useRecordRoll, type RollVisibility } from '@/features/dice/api';
import { haptic } from '@/lib/haptics';
import { secureRng } from '@/lib/random';
import { roll, type RollResult } from '@/rules/dice';
import { useTheme } from '@/theme/ThemeProvider';

import { DiceRoller, RollResultCard } from './DiceRoller';
import { useDefaultVisibility, VisibilityPicker } from './RollVisibility';

interface QuickRollProps {
  label: string;
  /** e.g. "1d20+9". */
  expression: string;
  campaignId?: string;
  characterId?: string | null;
  isGm?: boolean;
  /** Ask for a DC to get the degree of success (checks and saves). */
  withDc?: boolean;
  dcLabel?: string;
}

/**
 * One-tap roll for a sheet statistic: optional DC, who sees it, and the
 * result with its degree of success. A full custom roller stays one tap away.
 */
export function QuickRoll({
  label,
  expression,
  campaignId,
  characterId,
  isGm,
  withDc = true,
  dcLabel,
}: QuickRollProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const still = useMotionReduced();
  const record = useRecordRoll(campaignId, characterId);
  const defaultVisibility = useDefaultVisibility();
  const [visibility, setVisibility] = useState<RollVisibility>(defaultVisibility);
  const [dc, setDc] = useState('');
  const [result, setResult] = useState<RollResult | null>(null);
  const [count, setCount] = useState(0);
  const [custom, setCustom] = useState(false);
  const dcValue = dc.trim() === '' ? null : Number(dc);

  const go = () => {
    const outcome = roll(expression, { dc: dcValue, rng: secureRng });
    if (!outcome) return;
    haptic(outcome.natural === 20 ? 'success' : outcome.natural === 1 ? 'error' : 'heavy');
    setResult(outcome);
    setCount((n) => n + 1);
    record(outcome, label, visibility);
  };

  if (custom) {
    return (
      <View style={{ gap: spacing.md }}>
        <Button
          variant="ghost"
          icon="arrow-left"
          label={t('dice.quickBack')}
          onPress={() => setCustom(false)}
        />
        <DiceRoller
          campaignId={campaignId}
          characterId={characterId}
          isGm={isGm}
          initialExpression={expression}
          initialLabel={label}
        />
      </View>
    );
  }

  return (
    <View style={{ gap: spacing.md }}>
      {withDc ? (
        <View style={[styles.row, { gap: spacing.sm }]}>
          <View style={styles.dc}>
            <TextField
              label={dcLabel ?? t('dice.dcOptional')}
              value={dc}
              onChangeText={(v) => setDc(v.replace(/[^0-9]/g, '').slice(0, 2))}
              keyboardType="number-pad"
              placeholder="—"
            />
          </View>
          <Text variant="caption" color="textMuted" style={styles.flex}>
            {t('dice.dcHint')}
          </Text>
        </View>
      ) : null}
      {campaignId ? <VisibilityPicker value={visibility} onChange={setVisibility} isGm={isGm} /> : null}
      <Button
        size="lg"
        icon="dice-d20"
        label={t('dice.rollExpression', { expression })}
        onPress={go}
        fullWidth
        testID="quick-roll"
      />
      {result ? <RollResultCard key={count} result={result} label={label} still={still} /> : null}
      <View style={styles.center}>
        <Chip size="sm" icon="tune-variant" label={t('dice.customRoll')} onPress={() => setCustom(true)} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  dc: { width: 130 },
  center: { alignItems: 'center' },
});
