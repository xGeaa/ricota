import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, {
  FadeIn,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import {
  Button,
  Card,
  Chip,
  Icon,
  PressableScale,
  Text,
  TextField,
  Toggle,
  useMotionReduced,
} from '@/components/ui';
import { useUserId } from '@/features/auth/session';
import { useLocalRolls, useShareRoll } from '@/features/dice/api';
import { haptic } from '@/lib/haptics';
import { secureRng } from '@/lib/random';
import {
  formatTerms,
  MAX_DICE,
  parseDice,
  rollTerms,
  STANDARD_DICE,
  type DiceTerm,
  type RollResult,
} from '@/rules/dice';
import { formatBonus } from '@/rules/sheet';
import type { DegreeOfSuccess } from '@/rules/types';
import { useSettings } from '@/stores/settings';
import { useTheme } from '@/theme/ThemeProvider';
import type { ThemeColors } from '@/theme/tokens';

export const DEGREE_TONE: Record<
  DegreeOfSuccess,
  { color: keyof ThemeColors; icon: 'star-four-points' | 'check-bold' | 'close-thick' | 'skull' }
> = {
  critical_success: { color: 'accentStrong', icon: 'star-four-points' },
  success: { color: 'success', icon: 'check-bold' },
  failure: { color: 'danger', icon: 'close-thick' },
  critical_failure: { color: 'danger', icon: 'skull' },
};

interface DiceRollerProps {
  /** Campaign to share rolls with (optional). */
  campaignId?: string;
  characterId?: string | null;
  isGm?: boolean;
  /** Pre-filled expression, e.g. from a sheet stat (remount with a `key` to change it). */
  initialExpression?: string;
  initialLabel?: string;
  onRolled?: (roll: RollResult) => void;
}

export function DiceRoller({
  campaignId,
  characterId,
  isGm,
  initialExpression = '1d20',
  initialLabel = '',
  onRolled,
}: DiceRollerProps) {
  const { t } = useTranslation();
  const { colors, spacing, radii } = useTheme();
  const userId = useUserId();
  const shareDefault = useSettings((s) => s.shareRollsByDefault);
  const addLocal = useLocalRolls((s) => s.add);
  const share = useShareRoll();
  const still = useMotionReduced();
  const [expression, setExpression] = useState(initialExpression);
  const [label, setLabel] = useState(initialLabel);
  const [dc, setDc] = useState('');
  const [shared, setShared] = useState(shareDefault);
  const [secret, setSecret] = useState(false);
  const [result, setResult] = useState<RollResult | null>(null);
  const [rollCount, setRollCount] = useState(0);

  const parsed = parseDice(expression);
  const dcValue = dc.trim() === '' ? null : Number(dc);
  const dcValid = dcValue === null || (Number.isInteger(dcValue) && dcValue >= 0 && dcValue <= 99);

  const addDie = (sides: number) => {
    haptic('select');
    const current = parseDice(expression);
    if (!current.ok) return setExpression(`1d${sides}`);
    const terms: DiceTerm[] = [...current.terms];
    const existing = terms.findIndex(
      (term) => term.kind === 'dice' && term.sides === sides && term.sign === 1,
    );
    const found = terms[existing];
    if (found?.kind === 'dice') {
      terms[existing] = { ...found, count: Math.min(found.count + 1, MAX_DICE) };
    } else {
      const firstMod = terms.findIndex((term) => term.kind === 'mod');
      terms.splice(firstMod === -1 ? terms.length : firstMod, 0, { kind: 'dice', sign: 1, count: 1, sides });
    }
    const next = parseDice(formatTerms(terms));
    if (next.ok) setExpression(next.normalized);
  };

  const shiftModifier = (delta: number) => {
    haptic('select');
    const current = parseDice(expression);
    const terms = current.ok ? current.terms : [];
    const dice = terms.filter((term) => term.kind === 'dice');
    const mod = terms.reduce((acc, term) => acc + (term.kind === 'mod' ? term.value : 0), 0) + delta;
    const next: DiceTerm[] = [
      ...(dice.length ? dice : [{ kind: 'dice' as const, sign: 1 as const, count: 1, sides: 20 }]),
    ];
    if (mod !== 0) next.push({ kind: 'mod', value: mod });
    setExpression(formatTerms(next));
  };

  const doRoll = () => {
    if (!parsed.ok || !dcValid) {
      haptic('error');
      return;
    }
    const outcome = rollTerms(parsed.terms, { dc: dcValue, rng: secureRng });
    setResult(outcome);
    setRollCount((n) => n + 1);
    haptic(outcome.natural === 20 ? 'success' : outcome.natural === 1 ? 'error' : 'heavy');
    addLocal({
      ...outcome,
      id: `${Date.now()}`,
      label: label.trim(),
      at: Date.now(),
      shared: !!campaignId && shared,
    });
    onRolled?.(outcome);
    if (campaignId && shared && userId) {
      share.mutate({
        campaignId,
        userId,
        characterId,
        label: label.trim(),
        roll: outcome,
        secret: isGm ? secret : false,
      });
    }
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <View style={[styles.dice, { gap: spacing.sm }]}>
        {STANDARD_DICE.map((sides) => (
          <PressableScale
            key={sides}
            onPress={() => addDie(sides)}
            hapticKind={false}
            accessibilityRole="button"
            accessibilityLabel={t('dice.addDie', { sides })}
            style={[
              styles.die,
              {
                backgroundColor: colors.surfaceRaised,
                borderColor: colors.borderStrong,
                borderRadius: radii.md,
              },
            ]}>
            <Icon
              name={
                sides === 20
                  ? 'dice-d20-outline'
                  : sides === 6
                    ? 'dice-d6-outline'
                    : sides === 4
                      ? 'dice-d4-outline'
                      : sides === 8
                        ? 'dice-d8-outline'
                        : sides === 10 || sides === 100
                          ? 'dice-d10-outline'
                          : 'dice-d12-outline'
              }
              size={22}
              color="accentStrong"
            />
            <Text variant="label">d{sides}</Text>
          </PressableScale>
        ))}
      </View>

      <View style={[styles.exprRow, { gap: spacing.sm }]}>
        <View style={styles.flex}>
          <TextField
            label={t('dice.expression')}
            value={expression}
            onChangeText={setExpression}
            autoCapitalize="none"
            autoCorrect={false}
            error={parsed.ok || !expression ? null : t(`dice.errors.${parsed.error}`)}
            returnKeyType="go"
            onSubmitEditing={doRoll}
          />
        </View>
        <View style={[styles.modButtons, { gap: spacing.xs }]}>
          <Button
            size="sm"
            variant="secondary"
            label="−1"
            accessibilityLabel={t('dice.modifierDown')}
            onPress={() => shiftModifier(-1)}
          />
          <Button
            size="sm"
            variant="secondary"
            label="+1"
            accessibilityLabel={t('dice.modifierUp')}
            onPress={() => shiftModifier(1)}
          />
        </View>
      </View>

      <View style={[styles.exprRow, { gap: spacing.sm }]}>
        <View style={styles.dc}>
          <TextField
            label={t('dice.dc')}
            value={dc}
            onChangeText={(v) => setDc(v.replace(/[^0-9]/g, '').slice(0, 2))}
            keyboardType="number-pad"
            placeholder="—"
            error={dcValid ? null : t('validation.invalid')}
          />
        </View>
        <View style={styles.flex}>
          <TextField
            label={t('dice.label')}
            value={label}
            onChangeText={setLabel}
            placeholder={t('dice.labelPlaceholder')}
            maxLength={80}
          />
        </View>
      </View>

      {campaignId ? (
        <Card tone="sunken" padding={spacing.md}>
          <Toggle
            icon="share-variant-outline"
            label={t('dice.share')}
            description={t('dice.shareHint')}
            value={shared}
            onChange={setShared}
          />
          {isGm && shared ? (
            <Toggle
              icon="eye-off-outline"
              label={t('dice.secret')}
              description={t('dice.secretHint')}
              value={secret}
              onChange={setSecret}
            />
          ) : null}
        </Card>
      ) : null}

      <Button
        size="lg"
        icon="dice-multiple"
        label={t('dice.roll')}
        onPress={doRoll}
        disabled={!parsed.ok || !dcValid}
        fullWidth
        testID="roll-button"
      />

      {result ? <RollResultCard key={rollCount} result={result} label={label.trim()} still={still} /> : null}
    </View>
  );
}

export function RollResultCard({
  result,
  label,
  still,
}: {
  result: RollResult;
  label?: string;
  still?: boolean;
}) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const scale = useSharedValue(still ? 1 : 0.6);
  const rotate = useSharedValue(still ? 0 : -12);

  useEffect(() => {
    if (still) return;
    scale.set(withSequence(withSpring(1.12, { damping: 9, stiffness: 260 }), withSpring(1, { damping: 14 })));
    rotate.set(withTiming(0, { duration: 420 }));
  }, [scale, rotate, still]);

  const totalStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.get() }, { rotate: `${rotate.get()}deg` }],
  }));
  const crit = result.natural === 20 ? 'nat20' : result.natural === 1 ? 'nat1' : null;
  const degree = result.degree ? DEGREE_TONE[result.degree] : null;

  return (
    <Animated.View entering={still ? undefined : FadeIn.duration(180)}>
      <Card
        tone={crit === 'nat20' ? 'accent' : crit === 'nat1' ? 'danger' : 'default'}
        accessibilityLabel={t('dice.resultA11y', { total: result.total, expression: result.expression })}>
        <View style={[styles.result, { gap: spacing.sm }]} accessibilityLiveRegion="polite">
          {label ? (
            <Text variant="overline" color="textMuted" uppercase>
              {label}
            </Text>
          ) : null}
          <Animated.View style={totalStyle}>
            <Text
              variant="hero"
              style={[
                styles.total,
                {
                  color:
                    crit === 'nat20' ? colors.accentStrong : crit === 'nat1' ? colors.danger : colors.text,
                },
              ]}>
              {result.total}
            </Text>
          </Animated.View>
          <Text variant="mono" color="textMuted" align="center">
            {result.terms
              .map((term) =>
                term.kind === 'dice'
                  ? `${term.sign < 0 ? '−' : ''}[${term.values.join(', ')}]`
                  : formatBonus(term.value),
              )
              .join(' ')}
          </Text>
          <View style={styles.chips}>
            <Chip size="sm" label={result.expression} />
            {crit ? (
              <Chip size="sm" tone={crit === 'nat20' ? 'accent' : 'danger'} label={t(`dice.${crit}`)} />
            ) : null}
            {result.degree && degree ? (
              <Chip
                size="sm"
                tone={
                  result.degree.startsWith('critical_s')
                    ? 'accent'
                    : result.degree === 'success'
                      ? 'success'
                      : 'danger'
                }
                icon={degree.icon}
                label={t(`dice.degrees.${result.degree}`)}
              />
            ) : null}
            {result.dc !== null ? <Chip size="sm" label={t('dice.vsDc', { dc: result.dc })} /> : null}
          </View>
        </View>
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  dice: { flexDirection: 'row', flexWrap: 'wrap' },
  die: { width: 72, height: 64, alignItems: 'center', justifyContent: 'center', borderWidth: 1, gap: 2 },
  exprRow: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1 },
  dc: { width: 110 },
  modButtons: { flexDirection: 'row', paddingTop: 26 },
  result: { alignItems: 'center' },
  total: { fontSize: 64, lineHeight: 74 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
});
