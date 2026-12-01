import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  FadeInUp,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { FeatPicker } from '@/components/character/catalog/FeatPicker';
import { SpellPicker } from '@/components/character/catalog/SpellPicker';
import { AbilityPicker } from '@/components/character/wizard/AbilityPicker';
import { AbilityTable } from '@/components/character/wizard/AbilityTable';
import {
  BottomSheet,
  Button,
  Card,
  Chip,
  EmptyState,
  Icon,
  ProgressBar,
  Screen,
  Section,
  SkeletonCard,
  StatBadge,
  Text,
  TextField,
  useMotionReduced,
} from '@/components/ui';
import { toJson, useCharacter, useCharacterState, useUpdateCharacter } from '@/features/characters/api';
import { spellToSheet } from '@/features/compendium/addTo';
import { haptic } from '@/lib/haptics';
import { parseCharacter, newEntryId, type Character } from '@/rules/character';
import { heritageById } from '@/rules/data/ancestries';
import type { FeatType } from '@/rules/data/catalog';
import { canIncreaseSkill, planLevelUp, type LevelChoice } from '@/rules/levelUp';
import { rankKey } from '@/rules/proficiency';
import type { Feat, Spell } from '@/rules/schemas';
import { computeSheet, formatBonus } from '@/rules/sheet';
import { maxSpellRank } from '@/rules/spells';
import { SKILLS, type Ability, type Rank, type SkillId } from '@/rules/types';
import { toast } from '@/stores/feedback';
import { useTheme } from '@/theme/ThemeProvider';

type FeatChoice = Extract<LevelChoice, 'ancestryFeat' | 'classFeat' | 'skillFeat' | 'generalFeat'>;
const PICKER_TYPE: Record<FeatChoice, FeatType> = {
  ancestryFeat: 'ancestry',
  classFeat: 'class',
  skillFeat: 'skill',
  generalFeat: 'general',
};
const FEAT_TYPE: Record<FeatChoice, Feat['type']> = {
  ancestryFeat: 'ancestry',
  classFeat: 'class',
  skillFeat: 'skill',
  generalFeat: 'general',
};
type Step = 'celebrate' | 'abilityBoosts' | 'skillIncrease' | 'feats' | 'spells' | 'review';

function Sparkle({ delay, x, y, size }: { delay: number; x: number; y: number; size: number }) {
  const progress = useSharedValue(0);
  useEffect(() => {
    progress.set(
      withDelay(
        delay,
        withRepeat(
          withSequence(
            withTiming(1, { duration: 900, easing: Easing.out(Easing.quad) }),
            withTiming(0, { duration: 900 }),
          ),
          -1,
        ),
      ),
    );
  }, [progress, delay]);
  const style = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ scale: 0.5 + progress.get() * 0.7 }, { rotate: `${progress.get() * 90}deg` }],
  }));
  return (
    <Animated.View style={[{ position: 'absolute', left: `${x}%`, top: `${y}%` }, style]}>
      <Icon name="star-four-points" size={size} color="accentStrong" />
    </Animated.View>
  );
}

function Celebration({ level }: { level: number }) {
  const { t } = useTranslation();
  const { colors, shadows } = useTheme();
  const still = useMotionReduced();
  const scale = useSharedValue(still ? 1 : 0.3);
  const glow = useSharedValue(0);
  useEffect(() => {
    if (still) return;
    scale.set(withSequence(withSpring(1.15, { damping: 8, stiffness: 180 }), withSpring(1, { damping: 12 })));
    glow.set(withRepeat(withTiming(1, { duration: 1400 }), -1, true));
    haptic('success');
  }, [scale, glow, still]);
  const medal = useAnimatedStyle(() => ({ transform: [{ scale: scale.get() }] }));
  const halo = useAnimatedStyle(() => ({
    opacity: 0.25 + glow.get() * 0.35,
    transform: [{ scale: 1 + glow.get() * 0.12 }],
  }));

  return (
    <View
      style={styles.celebrate}
      accessible
      accessibilityRole="header"
      accessibilityLabel={t('levelUp.reached', { level })}>
      {!still ? (
        <>
          <Sparkle delay={0} x={12} y={18} size={18} />
          <Sparkle delay={300} x={78} y={12} size={24} />
          <Sparkle delay={600} x={84} y={62} size={16} />
          <Sparkle delay={900} x={8} y={70} size={22} />
          <Sparkle delay={450} x={48} y={2} size={14} />
        </>
      ) : null}
      <Animated.View style={[styles.halo, { backgroundColor: colors.accent }, halo]} />
      <Animated.View
        style={[
          styles.medal,
          shadows.glow,
          { borderColor: colors.accent, backgroundColor: colors.surfaceRaised },
          medal,
        ]}>
        <Text variant="overline" color="accentStrong" uppercase>
          {t('common.level')}
        </Text>
        <Text variant="hero" style={styles.levelNumber}>
          {level}
        </Text>
      </Animated.View>
      <Animated.View entering={still ? undefined : FadeInUp.delay(350)}>
        <Text variant="title" align="center">
          {t('levelUp.congrats')}
        </Text>
      </Animated.View>
    </View>
  );
}

export default function LevelUpScreen() {
  const { id, gm } = useLocalSearchParams<{ id: string; gm?: string }>();
  const { t } = useTranslation();
  const query = useCharacter(id);
  if (query.isPending) {
    return (
      <Screen>
        <SkeletonCard lines={4} />
      </Screen>
    );
  }
  if (!query.data) {
    return (
      <Screen>
        <EmptyState icon="account-alert-outline" title={t('errors.loadFailed')} />
      </Screen>
    );
  }
  return <LevelUpFlow character={parseCharacter(query.data)} asGm={gm === '1'} />;
}

function LevelUpFlow({ character, asGm }: { character: Character; asGm: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { spacing } = useTheme();
  const still = useMotionReduced();
  const update = useUpdateCharacter(character.id);
  const state = useCharacterState(character.id);
  // When the GM already raised the level (XP), the player completes the
  // choices of each pending level one at a time without changing the level.
  const choicesDone = character.details.choicesLevel ?? character.level;
  const pending = choicesDone < character.level;
  const level = pending ? choicesDone + 1 : character.level + 1;
  const base = useMemo(
    () => (pending ? { ...character, level: level - 1 } : character),
    [character, pending, level],
  );
  const before = useMemo(() => computeSheet(base), [base]);
  const heritage = heritageById(character.heritageId);
  const versatile = heritage && !heritage.ancestry ? heritage.id : null;
  const classData = before.classData;
  const plan = useMemo(() => (classData ? planLevelUp(classData, level) : null), [classData, level]);

  const [boosts, setBoosts] = useState<Ability[]>([]);
  const [skill, setSkill] = useState<SkillId | null>(null);
  const [feats, setFeats] = useState<Partial<Record<FeatChoice, { name: string; ref?: string }>>>({});
  const [pickingFeat, setPickingFeat] = useState<FeatChoice | null>(null);
  const [pickedSpells, setPickedSpells] = useState<Spell[]>([]);
  const [pickingSpell, setPickingSpell] = useState(false);
  const [spells, setSpells] = useState<string[]>(['']);
  const [index, setIndex] = useState(0);

  const steps: Step[] = useMemo(() => {
    const list: Step[] = ['celebrate'];
    if (!plan) return list;
    if (plan.choices.includes('abilityBoosts')) list.push('abilityBoosts');
    if (plan.choices.includes('skillIncrease')) list.push('skillIncrease');
    if (plan.choices.some((c) => c in FEAT_TYPE)) list.push('feats');
    if (plan.choices.includes('spells')) list.push('spells');
    list.push('review');
    return list;
  }, [plan]);

  const next: Character = useMemo(() => {
    const skillRanks = { ...character.skillRanks };
    if (skill) skillRanks[skill] = Math.min(4, (skillRanks[skill] ?? 0) + 1) as Rank;
    return {
      ...base,
      level,
      boosts: boosts.length
        ? { ...character.boosts, levels: { ...character.boosts.levels, [String(level)]: boosts } }
        : character.boosts,
      skillRanks,
    };
  }, [character, base, level, boosts, skill]);
  const after = useMemo(() => computeSheet(next), [next]);
  const hpGain = after.hp.max - before.hp.max;

  if (!pending && !asGm) {
    return (
      <Screen>
        <EmptyState
          icon="account-lock-outline"
          title={t('levelUp.gmOnlyTitle')}
          message={t('levelUp.gmOnlyMessage')}
          action={{ label: t('common.back'), icon: 'arrow-left', onPress: () => router.back() }}
        />
      </Screen>
    );
  }

  if (!classData || !plan) {
    return (
      <Screen>
        <EmptyState
          icon="alert-outline"
          title={t('errors.unknown')}
          action={{ label: t('common.back'), onPress: () => router.back() }}
        />
      </Screen>
    );
  }

  const step = steps[index] ?? 'celebrate';
  const canContinue =
    step === 'abilityBoosts' ? boosts.length === 4 : step === 'skillIncrease' ? !!skill : true;

  const apply = () => {
    const newFeats: Feat[] = (Object.entries(feats) as [FeatChoice, { name: string; ref?: string }][])
      .filter(([, f]) => f.name.trim())
      .map(([choice, f]) => ({
        id: newEntryId('feat'),
        name: f.name.trim(),
        type: FEAT_TYPE[choice],
        level,
        notes: '',
        ...(f.ref ? { ref: f.ref } : {}),
      }));
    const rank = plan.newSpellRank ?? Math.max(1, Math.ceil(level / 2));
    const newSpells: Spell[] = spells
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name) => ({
        id: newEntryId('spell'),
        name,
        rank: Math.min(rank, 10),
        kind: 'spell',
        actions: '2',
        prepared: false,
        notes: '',
      }));

    update.mutate(
      {
        ...(pending ? {} : { level }),
        details: toJson({ ...character.details, choicesLevel: level }),
        ability_boosts: toJson(next.boosts),
        skill_ranks: toJson(next.skillRanks),
        feats: toJson([...character.feats, ...newFeats]),
        spells: toJson([...character.spells, ...pickedSpells, ...newSpells]),
      },
      {
        onSuccess: () => {
          if (hpGain > 0) state.mutate({ op: 'adjustHp', delta: hpGain, maxHp: after.hp.max });
          haptic('success');
          toast(t('levelUp.done', { name: character.name, level }), {
            tone: 'success',
            icon: 'party-popper',
            durationMs: 4500,
          });
          router.back();
        },
      },
    );
  };

  const goNext = () => {
    if (step === 'review') return apply();
    haptic('select');
    setIndex((i) => Math.min(steps.length - 1, i + 1));
  };

  return (
    <Screen
      footer={
        <View style={[styles.row, { gap: spacing.sm }]}>
          {index > 0 ? (
            <Button
              variant="secondary"
              icon="arrow-left"
              label={t('common.back')}
              onPress={() => setIndex(index - 1)}
            />
          ) : (
            <Button variant="ghost" label={t('common.cancel')} onPress={() => router.back()} />
          )}
          <Button
            style={styles.flex}
            label={
              step === 'review'
                ? t('levelUp.apply', { level })
                : step === 'celebrate'
                  ? t('levelUp.start')
                  : t('common.next')
            }
            icon={step === 'review' ? 'check-decagram' : undefined}
            iconRight={step === 'review' ? undefined : 'arrow-right'}
            disabled={!canContinue}
            loading={update.isPending}
            onPress={goNext}
          />
        </View>
      }>
      <ProgressBar
        value={index + 1}
        max={steps.length}
        height={6}
        accessibilityLabel={t('wizard.progress')}
      />
      <Animated.View
        key={step}
        entering={still ? undefined : FadeInDown.duration(260)}
        style={{ gap: spacing.lg }}>
        {step === 'celebrate' ? (
          <>
            <Celebration level={level} />
            <View style={[styles.row, styles.wrap, { gap: spacing.sm }]}>
              <StatBadge
                icon="heart"
                label={t('sheet.hp')}
                value={`+${hpGain}`}
                sublabel={t('levelUp.hpAfter', { max: after.hp.max })}
                tone="success"
              />
              {plan.newSpellRank ? (
                <StatBadge
                  icon="auto-fix"
                  label={t('levelUp.newRank')}
                  value={plan.newSpellRank}
                  tone="arcane"
                />
              ) : null}
            </View>
            {plan.features.length ? (
              <Section title={t('levelUp.features')}>
                <View style={[styles.wrap, styles.row, { gap: spacing.sm }]}>
                  {plan.features.map((f, i) => (
                    <Animated.View key={f} entering={still ? undefined : FadeIn.delay(400 + i * 120)}>
                      <Chip tone="accent" icon="star-four-points-outline" label={t(`rules.features.${f}`)} />
                    </Animated.View>
                  ))}
                </View>
              </Section>
            ) : null}
            {plan.rankChanges.length ? (
              <Section title={t('levelUp.proficiencies')}>
                <View style={{ gap: spacing.xs }}>
                  {plan.rankChanges.map((c) => (
                    <View key={c.key} style={[styles.row, { gap: spacing.sm }]}>
                      <Icon name="arrow-up-bold" size={16} color="success" />
                      <Text style={styles.flex}>{t(`levelUp.rankKeys.${c.key}`)}</Text>
                      <Text color="textMuted">{t(`rules.ranks.${rankKey(c.from)}.name`)}</Text>
                      <Icon name="arrow-right" size={14} color="textSubtle" />
                      <Text variant="bodyStrong" color="success">
                        {t(`rules.ranks.${rankKey(c.to)}.name`)}
                      </Text>
                    </View>
                  ))}
                </View>
              </Section>
            ) : null}
            <Section title={t('levelUp.choices')}>
              <View style={[styles.row, styles.wrap, { gap: spacing.sm }]}>
                {plan.choices.map((c) => (
                  <Chip key={c} icon="gesture-tap" label={t(`levelUp.choice.${c}`)} />
                ))}
              </View>
            </Section>
          </>
        ) : step === 'abilityBoosts' ? (
          <>
            <Text variant="title">{t('levelUp.choice.abilityBoosts')}</Text>
            <Text color="textMuted">{t('levelUp.boostsHint')}</Text>
            <Card tone="sunken">
              <AbilityTable scores={after.scores} mods={after.mods} />
            </Card>
            <AbilityPicker label={t('wizard.freeBoosts')} value={boosts} max={4} onChange={setBoosts} />
          </>
        ) : step === 'skillIncrease' ? (
          <>
            <Text variant="title">{t('levelUp.choice.skillIncrease')}</Text>
            <Text color="textMuted">{t('levelUp.skillHint')}</Text>
            <View style={[styles.row, styles.wrap, { gap: spacing.sm }]}>
              {SKILLS.map((s) => {
                const current = (character.skillRanks[s] ?? 0) as Rank;
                const allowed = canIncreaseSkill(current, level);
                return (
                  <Chip
                    key={s}
                    label={`${t(`rules.skills.${s}`)} · ${t(`rules.ranks.${rankKey(current)}.short`)}${skill === s ? ` → ${t(`rules.ranks.${rankKey(Math.min(4, current + 1) as Rank)}.short`)}` : ''}`}
                    selected={skill === s}
                    onPress={allowed ? () => setSkill(s) : undefined}
                    style={allowed ? undefined : styles.disabled}
                  />
                );
              })}
            </View>
            {skill ? (
              <Text color="success">
                {t('levelUp.skillResult', {
                  skill: t(`rules.skills.${skill}`),
                  total: formatBonus(after.skills[skill].total),
                })}
              </Text>
            ) : null}
          </>
        ) : step === 'feats' ? (
          <>
            <Text variant="title">{t('levelUp.featsTitle')}</Text>
            <Text color="textMuted">{t('levelUp.featsHint')}</Text>
            {plan.choices
              .filter((c): c is FeatChoice => c in FEAT_TYPE)
              .map((c) => (
                <View key={c} style={{ gap: spacing.xs }}>
                  <TextField
                    label={t(`levelUp.choice.${c}`)}
                    icon="star-four-points-outline"
                    value={feats[c]?.name ?? ''}
                    onChangeText={(v) => setFeats({ ...feats, [c]: { name: v } })}
                    maxLength={60}
                    placeholder={t('levelUp.featPlaceholder')}
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    icon="format-list-bulleted"
                    label={t('catalog.fromCatalog')}
                    onPress={() => setPickingFeat(c)}
                  />
                </View>
              ))}
            <BottomSheet
              visible={pickingFeat !== null}
              onClose={() => setPickingFeat(null)}
              title={pickingFeat ? t(`levelUp.choice.${pickingFeat}`) : ''}
              maxHeightRatio={0.92}>
              {pickingFeat ? (
                <FeatPicker
                  types={[PICKER_TYPE[pickingFeat]]}
                  ancestryOwners={[character.ancestryId, ...(versatile ? [versatile] : [])]}
                  classId={character.classId}
                  maxLevel={level}
                  taken={new Set(character.feats.flatMap((f) => (f.ref ? [f.ref] : [])))}
                  onPick={(f) => {
                    setFeats({ ...feats, [pickingFeat]: { name: f.name.slice(0, 60), ref: f.id } });
                    setPickingFeat(null);
                  }}
                />
              ) : null}
            </BottomSheet>
          </>
        ) : step === 'spells' ? (
          <>
            <Text variant="title">{t('levelUp.spellsTitle')}</Text>
            <Text color="textMuted">
              {plan.newSpellRank
                ? t('levelUp.spellsNewRank', { rank: plan.newSpellRank })
                : t('levelUp.spellsHint')}
            </Text>
            {plan.slotChanges.map((s) => (
              <Chip
                key={s.rank}
                tone="arcane"
                label={t('levelUp.slotChange', { rank: s.rank, from: s.from, to: s.to })}
              />
            ))}
            {classData.spellcasting ? (
              <Button
                variant="secondary"
                icon="format-list-bulleted"
                label={t('catalog.fromCatalog')}
                onPress={() => setPickingSpell(true)}
              />
            ) : null}
            {pickedSpells.length ? (
              <View style={[styles.row, styles.wrap, { gap: spacing.xs }]}>
                {pickedSpells.map((sp) => (
                  <Chip
                    key={sp.id}
                    tone="arcane"
                    label={sp.name}
                    onRemove={() => setPickedSpells(pickedSpells.filter((x) => x !== sp))}
                    removeLabel={t('common.removeNamed', { name: sp.name })}
                  />
                ))}
              </View>
            ) : null}
            <BottomSheet
              visible={pickingSpell}
              onClose={() => setPickingSpell(false)}
              title={t('levelUp.spellsTitle')}
              maxHeightRatio={0.92}>
              {pickingSpell ? (
                <SpellPicker
                  tradition={after.spellcasting?.tradition ?? null}
                  maxRank={Math.max(1, maxSpellRank(level))}
                  taken={
                    new Set([...character.spells, ...pickedSpells].flatMap((x) => (x.ref ? [x.ref] : [])))
                  }
                  onPick={(row) => setPickedSpells([...pickedSpells, spellToSheet(row)])}
                />
              ) : null}
            </BottomSheet>
            {spells.map((s, i) => (
              <TextField
                key={i}
                label={t('levelUp.spellN', { n: i + 1 })}
                value={s}
                onChangeText={(v) => {
                  const list = [...spells];
                  list[i] = v;
                  if (i === list.length - 1 && v.trim() && list.length < 10) list.push('');
                  setSpells(list);
                }}
                maxLength={60}
              />
            ))}
          </>
        ) : (
          <>
            <Text variant="title">{t('levelUp.review')}</Text>
            <View style={[styles.row, styles.wrap, { gap: spacing.sm }]}>
              <StatBadge label={t('sheet.hp')} value={after.hp.max} sublabel={`+${hpGain}`} tone="success" />
              <StatBadge
                label={t('sheet.ac')}
                value={after.ac.total}
                modified={after.ac.total > before.ac.total ? 'up' : null}
              />
              <StatBadge
                label={t('sheet.perception')}
                value={formatBonus(after.perception.total)}
                modified={after.perception.total > before.perception.total ? 'up' : null}
              />
              <StatBadge label={t('sheet.classDC')} value={after.classDC.dc} tone="text" />
            </View>
            <View style={[styles.row, styles.wrap, { gap: spacing.sm }]}>
              {(['fortitude', 'reflex', 'will'] as const).map((s) => (
                <StatBadge
                  key={s}
                  label={t(`rules.saves.${s}`)}
                  value={formatBonus(after.saves[s].total)}
                  tone="info"
                  modified={after.saves[s].total > before.saves[s].total ? 'up' : null}
                />
              ))}
            </View>
            {Object.values(feats).some((f) => f?.name.trim()) || pickedSpells.length ? (
              <Section title={t('levelUp.reviewChoices')}>
                <View style={[styles.row, styles.wrap, { gap: spacing.sm }]}>
                  {Object.values(feats)
                    .filter((f): f is { name: string; ref?: string } => !!f?.name.trim())
                    .map((f) => (
                      <Chip key={f.name} tone="accent" icon="star-four-points-outline" label={f.name} />
                    ))}
                  {pickedSpells.map((sp) => (
                    <Chip key={sp.id} tone="arcane" icon="auto-fix" label={sp.name} />
                  ))}
                </View>
              </Section>
            ) : null}
            <Text variant="caption" color="textMuted">
              {t('levelUp.reviewHint')}
            </Text>
          </>
        )}
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexWrap: 'wrap' },
  flex: { flex: 1 },
  celebrate: { alignItems: 'center', justifyContent: 'center', paddingVertical: 24, gap: 18, minHeight: 280 },
  halo: { position: 'absolute', width: 220, height: 220, borderRadius: 110, top: 18 },
  medal: {
    width: 160,
    height: 160,
    borderRadius: 80,
    borderWidth: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  levelNumber: { fontSize: 72, lineHeight: 82 },
  disabled: { opacity: 0.4 },
});
