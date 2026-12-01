import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { traitLabel } from '@/i18n/pf2eTerms';
import { StyleSheet, View } from 'react-native';

import { RollResultCard } from '@/components/dice/DiceRoller';
import { useDefaultVisibility, VisibilityPicker } from '@/components/dice/RollVisibility';
import {
  BottomSheet,
  Button,
  Card,
  Chip,
  Segmented,
  Text,
  TextField,
  useMotionReduced,
} from '@/components/ui';
import { useRecordRoll, type RollVisibility } from '@/features/dice/api';
import { haptic } from '@/lib/haptics';
import { secureRng } from '@/lib/random';
import { checkExpression, roll, type RollResult } from '@/rules/dice';
import { formatBonus, type StrikeData } from '@/rules/sheet';
import { rollStrikeDamage, strikeDamageExpression, type DamageRoll } from '@/rules/strike';
import { useTheme } from '@/theme/ThemeProvider';

interface StrikeSheetProps {
  strike: StrikeData | null;
  name: string;
  onClose: () => void;
  campaignId?: string;
  characterId?: string;
  isGm?: boolean;
}

/**
 * Attack in two taps: pick which attack of the turn (multiple attack
 * penalty), roll against the target's AC, then roll normal or critical damage.
 */
export function StrikeSheet({ strike, name, onClose, campaignId, characterId, isGm }: StrikeSheetProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const still = useMotionReduced();
  const record = useRecordRoll(campaignId, characterId);
  const defaultVisibility = useDefaultVisibility();
  const [visibility, setVisibility] = useState<RollVisibility>(defaultVisibility);
  const [attackIndex, setAttackIndex] = useState<'0' | '1' | '2'>('0');
  const [ac, setAc] = useState('');
  const [attack, setAttack] = useState<RollResult | null>(null);
  const [damage, setDamage] = useState<DamageRoll | null>(null);
  const [count, setCount] = useState(0);
  if (!strike) return null;

  const bonus = strike.attacks[Number(attackIndex)] ?? strike.attacks[0];
  const acValue = ac.trim() === '' ? null : Number(ac);
  const degree = attack?.degree ?? null;
  const hit = degree === 'success' || degree === 'critical_success';
  const crit = degree === 'critical_success';

  const doAttack = () => {
    const outcome = roll(checkExpression(bonus), { dc: acValue, rng: secureRng });
    if (!outcome) return;
    haptic(outcome.natural === 20 ? 'success' : outcome.natural === 1 ? 'error' : 'heavy');
    setAttack(outcome);
    setDamage(null);
    setCount((n) => n + 1);
    record(outcome, `${name} · ${t('sheet.attackN', { n: Number(attackIndex) + 1 })}`, visibility);
    // The next attack this turn takes the multiple attack penalty.
    if (attackIndex !== '2') setAttackIndex(attackIndex === '0' ? '1' : '2');
  };

  const doDamage = (critical: boolean) => {
    const outcome = rollStrikeDamage(strike, critical, secureRng);
    haptic('heavy');
    setDamage(outcome);
    setCount((n) => n + 1);
    record(outcome, `${name} · ${critical ? t('sheet.criticalDamage') : t('sheet.damage')}`, visibility);
  };

  const close = () => {
    setAttack(null);
    setDamage(null);
    setAttackIndex('0');
    onClose();
  };

  return (
    <BottomSheet
      visible
      onClose={close}
      title={name}
      subtitle={`${strike.damageLabel} · ${strike.ranged ? t('sheet.ranged') : t('sheet.melee')}`}>
      <View style={{ gap: spacing.md }}>
        {strike.traits.length ? (
          <View style={styles.chips}>
            {strike.traits.map((trait) => (
              <Chip key={trait} size="sm" label={traitLabel(trait)} />
            ))}
          </View>
        ) : null}

        <Segmented
          label={t('sheet.whichAttack')}
          value={attackIndex}
          onChange={setAttackIndex}
          options={strike.attacks.map((value, i) => ({
            value: String(i) as '0' | '1' | '2',
            label: `${t(`sheet.attackOrdinal.${i}`)} ${formatBonus(value)}`,
          }))}
        />
        <Text variant="caption" color="textMuted">
          {t('sheet.mapHint')}
        </Text>

        <View style={[styles.row, { gap: spacing.sm }]}>
          <View style={styles.ac}>
            <TextField
              label={t('sheet.targetAc')}
              value={ac}
              onChangeText={(v) => setAc(v.replace(/[^0-9]/g, '').slice(0, 2))}
              keyboardType="number-pad"
              placeholder="—"
            />
          </View>
          <Text variant="caption" color="textMuted" style={styles.flex}>
            {t('sheet.targetAcHint')}
          </Text>
        </View>

        {campaignId ? <VisibilityPicker value={visibility} onChange={setVisibility} isGm={isGm} /> : null}

        <Button
          size="lg"
          icon="sword"
          label={t('sheet.attackWith', { bonus: formatBonus(bonus) })}
          onPress={doAttack}
          fullWidth
          testID="strike-attack"
        />

        {attack ? (
          <RollResultCard key={`a-${count}`} result={attack} label={t('sheet.attack')} still={still} />
        ) : null}

        {attack ? (
          <Card tone={crit ? 'accent' : 'sunken'} padding={spacing.md}>
            <View style={{ gap: spacing.sm }}>
              <Text variant="bodyStrong">
                {degree === null
                  ? t('sheet.hitUnknown')
                  : crit
                    ? t('sheet.critHit')
                    : hit
                      ? t('sheet.hit')
                      : t('sheet.miss')}
              </Text>
              {degree === null || hit ? (
                <View style={[styles.row, { gap: spacing.sm }]}>
                  {degree === null || !crit ? (
                    <Button
                      style={styles.flex}
                      variant={degree === null ? 'secondary' : 'primary'}
                      icon="water"
                      label={t('sheet.rollDamage', { expression: strikeDamageExpression(strike, false) })}
                      onPress={() => doDamage(false)}
                    />
                  ) : null}
                  {degree === null || crit ? (
                    <Button
                      style={styles.flex}
                      icon="star-four-points"
                      label={t('sheet.rollCritDamage')}
                      onPress={() => doDamage(true)}
                    />
                  ) : null}
                </View>
              ) : (
                <Text variant="caption" color="textMuted">
                  {t('sheet.missHint')}
                </Text>
              )}
            </View>
          </Card>
        ) : null}

        {damage ? (
          <View style={{ gap: spacing.xs }}>
            <RollResultCard
              key={`d-${count}`}
              result={damage}
              label={damage.critical ? t('sheet.criticalDamage') : t('sheet.damage')}
              still={still}
            />
            {damage.critical ? (
              <Text variant="caption" color="textMuted" align="center">
                {damage.extra
                  ? t('sheet.critExplainExtra', { trait: damage.extra.trait })
                  : t('sheet.critExplain')}
              </Text>
            ) : null}
          </View>
        ) : null}
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  ac: { width: 130 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
