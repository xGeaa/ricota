import { useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';

import { ConditionsBar } from '@/components/sheet/Conditions';
import {
  BottomSheet,
  Button,
  Card,
  Chip,
  EmptyState,
  Icon,
  IconButton,
  ProgressBar,
  Stepper,
  Text,
  TextField,
  Toggle,
  useMotionReduced,
} from '@/components/ui';
import { characterKeys, useCharacter } from '@/features/characters/api';
import { sheetModelOf } from '@/features/characters/useSheet';
import {
  npcConditions,
  useCombatActions,
  useCombatants,
  useNpcSecrets,
  type Combatant,
  type Encounter,
  type NpcSecret,
} from '@/features/combat/api';
import { haptic } from '@/lib/haptics';
import { secureRng } from '@/lib/random';
import type { CharacterRow } from '@/rules/character';
import { checkExpression, roll } from '@/rules/dice';
import { resolveConditions } from '@/rules/sheet';
import { confirm, toast } from '@/stores/feedback';
import { useFlashKey } from '@/stores/flash';
import { useTheme } from '@/theme/ThemeProvider';

interface InitiativeTrackerProps {
  campaignId: string;
  encounter: Encounter | null | undefined;
  isGm: boolean;
  myCharacterIds: string[];
  /** Seated PCs, to know whether everyone is already in the fight. */
  partySize: number;
}

const STATUS_TONE = {
  unknown: 'neutral',
  unhurt: 'success',
  hurt: 'info',
  bloodied: 'accent',
  critical: 'danger',
  down: 'danger',
} as const;

export function InitiativeTracker({
  campaignId,
  encounter,
  isGm,
  myCharacterIds,
  partySize,
}: InitiativeTrackerProps) {
  const { t } = useTranslation();
  const { spacing, shadows } = useTheme();
  const still = useMotionReduced();
  const qc = useQueryClient();
  const combatants = useCombatants(encounter?.id);
  const ids = (combatants.data ?? []).filter((c) => c.kind === 'npc').map((c) => c.id);
  const secrets = useNpcSecrets(encounter?.id, ids, isGm);
  const actions = useCombatActions(campaignId, encounter?.id);
  const [encounterName, setEncounterName] = useState('');
  const [npcSheet, setNpcSheet] = useState<'new' | string | null>(null);
  const [initiativeFor, setInitiativeFor] = useState<Combatant | null>(null);
  const list = combatants.data ?? [];
  const pcCount = list.filter((c) => c.kind === 'pc').length;

  if (!encounter) {
    return isGm ? (
      <Card>
        <View style={{ gap: spacing.md }}>
          <Text variant="heading">{t('combat.startTitle')}</Text>
          <Text color="textMuted">{t('combat.startHint')}</Text>
          <TextField
            label={t('combat.encounterName')}
            value={encounterName}
            onChangeText={setEncounterName}
            maxLength={60}
            placeholder={t('combat.encounterPlaceholder')}
          />
          <Button
            size="lg"
            icon="sword-cross"
            label={t('combat.start')}
            loading={actions.start.isPending}
            onPress={() =>
              actions.start.mutate(encounterName.trim(), {
                onSuccess: () => {
                  haptic('heavy');
                  setEncounterName('');
                },
              })
            }
          />
        </View>
        <View style={{ marginTop: spacing.md }}>
          <HowItWorks isGm />
        </View>
      </Card>
    ) : (
      <View style={{ gap: spacing.md }}>
        <EmptyState
          icon="shield-sword-outline"
          title={t('combat.noEncounter')}
          message={t('combat.noEncounterHint')}
        />
        <HowItWorks isGm={false} />
      </View>
    );
  }

  const current = list.find((c) => c.id === encounter.current_combatant_id);
  const started = encounter.round > 0 && !!current;
  const myTurn = !!current?.character_id && myCharacterIds.includes(current.character_id);
  const active = list.filter((c) => !c.is_delayed);
  const currentIndex = current ? active.findIndex((c) => c.id === current.id) : -1;
  const upNext = active.length > 1 ? active[(currentIndex + 1) % active.length] : undefined;
  const mine = list.filter((c) => !!c.character_id && myCharacterIds.includes(c.character_id));
  const myPending = mine.filter((c) => c.initiative === null);
  /** Turns until one of my characters acts (0 = now). */
  const turnsUntilMine = (() => {
    if (!started || currentIndex < 0) return null;
    for (let i = 0; i < active.length; i++) {
      const c = active[(currentIndex + i) % active.length];
      if (c?.character_id && myCharacterIds.includes(c.character_id)) return i;
    }
    return null;
  })();
  const npcCount = list.filter((c) => c.kind === 'npc').length;
  const unrolled = list.filter((c) => c.initiative === null);

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= list.length) return;
    const order = list.map((c) => c.id);
    const [moved] = order.splice(index, 1);
    if (moved) order.splice(target, 0, moved);
    actions.reorder.mutate(order);
  };

  /** PCs roll Perception straight away; NPCs open the sheet to enter their modifier. */
  const rollFor = (c: Combatant) => {
    if (c.kind === 'npc') {
      setInitiativeFor(c);
      return;
    }
    const row = c.character_id
      ? qc.getQueryData<CharacterRow>(characterKeys.detail(c.character_id))
      : undefined;
    const mod = row ? sheetModelOf(row).sheet.perception.total : 0;
    const result = roll(checkExpression(mod), { rng: secureRng });
    if (!result) return;
    haptic('heavy');
    actions.setInitiative.mutate({ combatantId: c.id, initiative: result.total });
    toast(t('combat.initiativeRolled', { name: c.name, total: result.total }), {
      tone: 'info',
      icon: 'dice-d20',
    });
  };

  const end = async () => {
    const ok = await confirm({
      title: t('combat.endTitle'),
      message: t('combat.endMessage'),
      confirmLabel: t('combat.end'),
      destructive: true,
      icon: 'flag-checkered',
    });
    if (ok) actions.end.mutate(undefined);
  };

  return (
    <View style={{ gap: spacing.md }}>
      <Card tone={myTurn ? 'accent' : 'default'} style={myTurn ? shadows.glow : undefined}>
        <View style={[styles.row, { gap: spacing.md }]}>
          <View style={styles.flex}>
            <Text variant="overline" color="accentStrong" uppercase>
              {started ? t('combat.round', { round: encounter.round }) : t('combat.preparing')}
            </Text>
            <Text variant="heading">{encounter.name || t('combat.encounter')}</Text>
          </View>
          {isGm ? (
            <IconButton
              icon="flag-checkered"
              label={t('combat.end')}
              onPress={() => void end()}
              variant="outlined"
            />
          ) : null}
        </View>

        {started && current ? (
          <View style={{ gap: spacing.sm, marginTop: spacing.md }} accessibilityLiveRegion="polite">
            <View style={[styles.row, { gap: spacing.sm }]}>
              <Icon name="chevron-right-circle" color="accentStrong" />
              <Text variant="subheading" color={myTurn ? 'accentStrong' : 'text'} style={styles.flex}>
                {myTurn ? t('combat.yourTurnBig') : t('combat.turnOf', { name: current.name })}
              </Text>
            </View>
            {upNext && upNext.id !== current.id ? (
              <Text variant="caption" color="textMuted">
                {t('combat.upNext', { name: upNext.name })}
              </Text>
            ) : null}
            {!isGm && !myTurn && turnsUntilMine !== null && turnsUntilMine > 0 ? (
              <Text variant="caption" color="textMuted">
                {t('combat.turnsUntilYours', { count: turnsUntilMine })}
              </Text>
            ) : null}
            {myTurn && !isGm ? (
              <Text variant="caption" color="textMuted">
                {t('combat.yourTurnHint')}
              </Text>
            ) : null}
          </View>
        ) : null}

        {isGm ? (
          started ? (
            <View style={[styles.wrap, { gap: spacing.sm, marginTop: spacing.md }]}>
              <Button
                size="lg"
                icon="skip-next"
                label={upNext ? t('combat.nextTo', { name: upNext.name }) : t('combat.next')}
                loading={actions.next.isPending}
                onPress={() => {
                  haptic('heavy');
                  actions.next.mutate(undefined);
                }}
                style={styles.grow}
                testID="next-turn"
              />
            </View>
          ) : (
            <PrepChecklist
              pcCount={pcCount}
              partySize={partySize}
              npcCount={npcCount}
              unrolled={unrolled}
              total={list.length}
              onAddParty={() => actions.addAllPcs.mutate(undefined)}
              onAddNpc={() => setNpcSheet('new')}
              onBegin={() => {
                haptic('heavy');
                actions.begin.mutate(undefined);
              }}
              beginning={actions.begin.isPending}
            />
          )
        ) : myTurn && current ? (
          <View style={[styles.wrap, { gap: spacing.sm, marginTop: spacing.md }]}>
            <Button
              size="lg"
              icon="check-circle-outline"
              label={t('combat.endMyTurn')}
              loading={actions.endMyTurn.isPending}
              onPress={() => {
                haptic('heavy');
                actions.endMyTurn.mutate(undefined);
              }}
              style={styles.grow}
              testID="end-my-turn"
            />
            <Button
              variant="secondary"
              icon="timer-sand"
              label={t('combat.delay')}
              onPress={() => actions.delay.mutate(current.id)}
            />
          </View>
        ) : !started && myPending.length ? (
          <View style={{ gap: spacing.sm, marginTop: spacing.md }}>
            <Text color="textMuted">{t('combat.rollYourInitiative')}</Text>
            {myPending.map((c) => (
              <Button
                key={c.id}
                size="lg"
                icon="dice-d20"
                label={
                  myPending.length === 1
                    ? t('combat.rollMyInitiative')
                    : t('combat.rollInitiativeFor', { name: c.name })
                }
                onPress={() => rollFor(c)}
                fullWidth
              />
            ))}
          </View>
        ) : !started ? (
          <Text color="textMuted" style={{ marginTop: spacing.md }}>
            {mine.length ? t('combat.waitingForGm') : t('combat.notInFight')}
          </Text>
        ) : null}
      </Card>

      {list.length === 0 ? (
        <EmptyState
          icon="account-group-outline"
          title={t('combat.empty')}
          message={isGm ? t('combat.emptyGm') : t('combat.emptyPlayer')}
        />
      ) : (
        <View style={{ gap: spacing.sm }}>
          <Text variant="overline" color="textMuted" uppercase>
            {t('combat.order')}
          </Text>
          {list.map((c, index) => (
            <Animated.View key={c.id} layout={still ? undefined : LinearTransition.springify().damping(18)}>
              <CombatantRow
                combatant={c}
                index={index}
                count={list.length}
                isCurrent={c.id === encounter.current_combatant_id}
                isGm={isGm}
                mine={!!c.character_id && myCharacterIds.includes(c.character_id)}
                secret={secrets.data?.[c.id]}
                onMove={(dir) => move(index, dir)}
                onInitiative={() => setInitiativeFor(c)}
                onRoll={() => rollFor(c)}
                onEditNpc={() => setNpcSheet(c.id)}
                onSetCurrent={() => actions.setCurrent.mutate(c.id)}
                onDelay={() => (c.is_delayed ? actions.resume.mutate(c.id) : actions.delay.mutate(c.id))}
                onRemove={async () => {
                  const ok = await confirm({
                    title: t('combat.removeTitle', { name: c.name }),
                    destructive: true,
                    confirmLabel: t('common.remove'),
                    icon: 'account-remove-outline',
                  });
                  if (ok) actions.remove.mutate(c.id);
                }}
                onNpcHp={(delta) => actions.adjustNpcHp.mutate({ combatantId: c.id, delta })}
              />
            </Animated.View>
          ))}
        </View>
      )}

      {isGm && started ? (
        <Button
          variant="secondary"
          icon="skull-outline"
          label={t('combat.addNpc')}
          onPress={() => setNpcSheet('new')}
        />
      ) : null}

      <WhoSeesWhat isGm={isGm} />
      <HowItWorks isGm={isGm} />

      <InitiativeSheet
        combatant={initiativeFor}
        perception={(() => {
          const row = initiativeFor?.character_id
            ? qc.getQueryData<CharacterRow>(characterKeys.detail(initiativeFor.character_id))
            : undefined;
          return row ? sheetModelOf(row).sheet.perception.total : 0;
        })()}
        onClose={() => setInitiativeFor(null)}
        onSave={(value) => {
          if (initiativeFor)
            actions.setInitiative.mutate({ combatantId: initiativeFor.id, initiative: value });
          setInitiativeFor(null);
        }}
      />
      {isGm ? (
        <NpcSheet
          target={npcSheet}
          combatant={list.find((c) => c.id === npcSheet)}
          secret={npcSheet && npcSheet !== 'new' ? secrets.data?.[npcSheet] : undefined}
          actions={actions}
          onClose={() => setNpcSheet(null)}
        />
      ) : null}
    </View>
  );
}

interface RowProps {
  combatant: Combatant;
  index: number;
  count: number;
  isCurrent: boolean;
  isGm: boolean;
  mine: boolean;
  secret?: NpcSecret;
  onMove: (dir: -1 | 1) => void;
  onInitiative: () => void;
  onRoll: () => void;
  onEditNpc: () => void;
  onSetCurrent: () => void;
  onDelay: () => void;
  onRemove: () => void;
  onNpcHp: (delta: number) => void;
}

function CombatantRow({
  combatant: c,
  index,
  count,
  isCurrent,
  isGm,
  mine,
  secret,
  onMove,
  onInitiative,
  onRoll,
  onEditNpc,
  onSetCurrent,
  onDelay,
  onRemove,
  onNpcHp,
}: RowProps) {
  const { t } = useTranslation();
  const { colors, spacing, shadows } = useTheme();
  const flashKey = useFlashKey(c.id);
  const pcQuery = useCharacter(c.character_id ?? undefined);
  const pcRow = pcQuery.data;
  const pcSheet = pcRow ? sheetModelOf(pcRow).sheet : null;
  const canSetInit = isGm || mine;
  const conditions = c.kind === 'npc' && isGm ? npcConditions(secret) : [];
  const [managing, setManaging] = useState(false);

  return (
    <Card
      flashKey={flashKey}
      tone={isCurrent ? 'accent' : c.is_delayed ? 'sunken' : 'default'}
      style={isCurrent ? shadows.glow : undefined}
      padding={spacing.md}
      accessibilityLabel={
        t('combat.rowA11y', { position: index + 1, name: c.name, initiative: c.initiative ?? '—' }) +
        (isCurrent ? `, ${t('combat.currentTurn')}` : '')
      }>
      <View style={[styles.row, { gap: spacing.md }]}>
        <View
          style={[
            styles.init,
            {
              borderColor: isCurrent ? colors.accent : colors.borderStrong,
              backgroundColor: isCurrent ? colors.accentSoft : colors.surfaceRaised,
            },
          ]}>
          <Text variant="statSmall" color={isCurrent ? 'accentStrong' : 'text'}>
            {c.initiative ?? '—'}
          </Text>
        </View>
        <View style={styles.flex}>
          <View style={[styles.row, { gap: 6 }]}>
            {isCurrent ? <Icon name="chevron-right-circle" size={18} color="accentStrong" /> : null}
            <Text variant="bodyStrong" numberOfLines={1} style={styles.flex}>
              {c.name}
            </Text>
          </View>
          <View style={[styles.wrap, { gap: 6, marginTop: 4 }]}>
            <Chip
              size="sm"
              tone={c.kind === 'pc' ? 'info' : 'danger'}
              icon={c.kind === 'pc' ? 'account' : 'skull-outline'}
              label={c.kind === 'pc' ? t('combat.pc') : t('combat.npc')}
            />
            {c.is_delayed ? <Chip size="sm" icon="timer-sand" label={t('combat.delayed')} /> : null}
            {!c.is_visible ? (
              <Chip size="sm" tone="arcane" icon="eye-off-outline" label={t('combat.hiddenFromPlayers')} />
            ) : null}
            {mine ? <Chip size="sm" tone="accent" icon="account-star" label={t('combat.you')} /> : null}
            {c.kind === 'npc' && (!isGm || !secret) ? (
              <Chip
                size="sm"
                tone={STATUS_TONE[c.health_status as keyof typeof STATUS_TONE] ?? 'neutral'}
                label={t(`combat.status.${c.health_status}`)}
              />
            ) : null}
            {conditions.map((cond) => (
              <Chip
                key={cond.id}
                size="sm"
                tone="danger"
                label={t(`rules.conditions.${cond.id}.name`)}
                value={cond.value}
              />
            ))}
          </View>
        </View>
        {canSetInit && c.initiative === null ? (
          <IconButton
            icon="dice-d20-outline"
            label={t('combat.rollInitiative')}
            onPress={onRoll}
            variant="filled"
          />
        ) : null}
      </View>

      {pcSheet && pcRow ? (
        <View style={{ marginTop: spacing.sm }}>
          <ProgressBar
            value={pcRow.hp_current}
            max={pcSheet.hp.max}
            extra={pcRow.hp_temp}
            health
            height={6}
            accessibilityLabel={t('sheet.hpValue', { current: pcRow.hp_current, max: pcSheet.hp.max })}
          />
        </View>
      ) : null}

      {c.kind === 'npc' && isGm && secret ? (
        <View style={{ marginTop: spacing.sm, gap: spacing.xs }}>
          <View style={[styles.row, { gap: spacing.sm }]}>
            <Icon name="lock-outline" size={16} color="textSubtle" />
            <Text variant="caption" color="textMuted" style={styles.flex}>
              {t('combat.npcStats', { hp: secret.hp_current, max: secret.hp_max, ac: secret.ac })}
            </Text>
            <Text variant="caption" color="textSubtle">
              {t('combat.onlyYou')}
            </Text>
          </View>
          <ProgressBar value={secret.hp_current} max={secret.hp_max} health height={6} />
          <View style={[styles.row, { gap: spacing.xs }]}>
            {[-10, -5, -1, 1, 5].map((d) => (
              <Button
                key={d}
                size="sm"
                variant="secondary"
                label={d > 0 ? `+${d}` : `−${-d}`}
                accessibilityLabel={d < 0 ? t('sheet.damageN', { n: -d }) : t('sheet.healN', { n: d })}
                onPress={() => onNpcHp(d)}
                style={styles.flex}
              />
            ))}
          </View>
        </View>
      ) : null}

      {isGm || canSetInit ? (
        <View style={[styles.wrap, { gap: spacing.xs, marginTop: spacing.sm }]}>
          {canSetInit ? (
            <Button
              size="sm"
              variant="ghost"
              icon="numeric"
              label={t('combat.setInitiative')}
              onPress={onInitiative}
            />
          ) : null}
          {isGm ? (
            <Button
              size="sm"
              variant="ghost"
              icon={managing ? 'chevron-up' : 'dots-horizontal'}
              label={managing ? t('combat.manageLess') : t('combat.manage')}
              onPress={() => setManaging((m) => !m)}
            />
          ) : null}
          {isGm && managing ? (
            <>
              <IconButton
                icon="arrow-up"
                label={t('combat.moveUp')}
                onPress={() => onMove(-1)}
                disabled={index === 0}
                size={40}
              />
              <IconButton
                icon="arrow-down"
                label={t('combat.moveDown')}
                onPress={() => onMove(1)}
                disabled={index === count - 1}
                size={40}
              />
              {!isCurrent ? (
                <IconButton icon="target" label={t('combat.makeCurrent')} onPress={onSetCurrent} size={40} />
              ) : null}
              <IconButton
                icon={c.is_delayed ? 'play-circle-outline' : 'timer-sand'}
                label={c.is_delayed ? t('combat.resume') : t('combat.delay')}
                onPress={onDelay}
                size={40}
              />
              {c.kind === 'npc' ? (
                <IconButton icon="pencil-outline" label={t('combat.editNpc')} onPress={onEditNpc} size={40} />
              ) : null}
              <IconButton
                icon="close"
                label={t('common.remove')}
                onPress={onRemove}
                size={40}
                color="danger"
              />
            </>
          ) : mine && c.is_delayed ? (
            <Button
              size="sm"
              variant="secondary"
              icon="play-circle-outline"
              label={t('combat.resume')}
              onPress={onDelay}
            />
          ) : null}
        </View>
      ) : null}
    </Card>
  );
}

function InitiativeSheet({
  combatant,
  perception,
  onClose,
  onSave,
}: {
  combatant: Combatant | null;
  /** Perception modifier for PCs (NPCs start at 0 and the GM adjusts it). */
  perception: number;
  onClose: () => void;
  onSave: (value: number) => void;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [value, setValue] = useState(10);
  const [modifier, setModifier] = useState(0);
  const [lastId, setLastId] = useState<string | null>(null);
  if ((combatant?.id ?? null) !== lastId) {
    setLastId(combatant?.id ?? null);
    setValue(combatant?.initiative ?? 10);
    setModifier(perception);
  }
  if (!combatant) return null;
  const rollNow = () => {
    const result = roll(checkExpression(modifier), { rng: secureRng });
    if (!result) return;
    haptic('heavy');
    toast(t('combat.initiativeRolled', { name: combatant.name, total: result.total }), {
      tone: 'info',
      icon: 'dice-d20',
    });
    onSave(result.total);
  };
  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={t('combat.setInitiativeFor', { name: combatant.name })}
      footer={
        <Button style={styles.grow} icon="check" label={t('common.save')} onPress={() => onSave(value)} />
      }>
      <View style={{ gap: spacing.md }}>
        <Card tone="sunken" padding={spacing.md}>
          <View style={{ gap: spacing.sm }}>
            <Text variant="bodyStrong">{t('combat.rollIt')}</Text>
            <Stepper
              label={combatant.kind === 'pc' ? t('combat.perceptionMod') : t('combat.initiativeMod')}
              value={modifier}
              onChange={setModifier}
              min={-10}
              max={50}
            />
            <Button
              icon="dice-d20"
              label={t('dice.rollExpression', { expression: checkExpression(modifier) })}
              onPress={rollNow}
              fullWidth
            />
          </View>
        </Card>
        <Text variant="bodyStrong">{t('combat.orTypeIt')}</Text>
        <Stepper label={t('combat.initiative')} value={value} onChange={setValue} min={-50} max={99} />
        <View style={styles.wrap}>
          {[5, 10, 15, 20, 25, 30].map((v) => (
            <Chip
              key={v}
              label={String(v)}
              selected={value === v}
              onPress={() => setValue(v)}
              style={{ marginRight: 8, marginBottom: 8 }}
            />
          ))}
        </View>
      </View>
    </BottomSheet>
  );
}

const STEP_ICONS = [
  'numeric-1-circle-outline',
  'numeric-2-circle-outline',
  'numeric-3-circle-outline',
] as const;

/** GM checklist before the first round: who is in, initiative, start. */
function PrepChecklist({
  pcCount,
  partySize,
  npcCount,
  unrolled,
  total,
  onAddParty,
  onAddNpc,
  onBegin,
  beginning,
}: {
  pcCount: number;
  partySize: number;
  npcCount: number;
  unrolled: Combatant[];
  total: number;
  onAddParty: () => void;
  onAddNpc: () => void;
  onBegin: () => void;
  beginning: boolean;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const steps = [
    {
      done: partySize > 0 && pcCount >= partySize,
      title: t('combat.prep.party', { count: pcCount, total: partySize }),
      hint: t('combat.prep.partyHint'),
      action:
        pcCount < partySize ? (
          <Button
            size="sm"
            variant="secondary"
            icon="account-multiple-plus-outline"
            label={t('combat.addParty')}
            onPress={onAddParty}
          />
        ) : null,
    },
    {
      done: npcCount > 0,
      title: t('combat.prep.enemies', { count: npcCount }),
      hint: t('combat.prep.enemiesHint'),
      action: (
        <Button
          size="sm"
          variant="secondary"
          icon="skull-outline"
          label={t('combat.addNpc')}
          onPress={onAddNpc}
        />
      ),
    },
    {
      done: total > 0 && unrolled.length === 0,
      title:
        unrolled.length === 0
          ? t('combat.prep.initiativeDone')
          : t('combat.prep.initiative', { names: unrolled.map((c) => c.name).join(', ') }),
      hint: t('combat.prep.initiativeHint'),
      action: null,
    },
  ];
  return (
    <View style={{ gap: spacing.md, marginTop: spacing.md }}>
      {steps.map((step, i) => (
        <View key={i} style={[styles.row, { gap: spacing.md, alignItems: 'flex-start' }]}>
          <Icon
            name={step.done ? 'check-circle' : (STEP_ICONS[i] ?? 'circle-outline')}
            color={step.done ? 'success' : 'accentStrong'}
          />
          <View style={[styles.flex, { gap: 4 }]}>
            <Text variant="bodyStrong">{step.title}</Text>
            <Text variant="caption" color="textMuted">
              {step.hint}
            </Text>
            {step.action ? <View style={styles.wrap}>{step.action}</View> : null}
          </View>
        </View>
      ))}
      <Button
        size="lg"
        icon="play"
        label={t('combat.begin')}
        disabled={total === 0}
        loading={beginning}
        onPress={onBegin}
        fullWidth
        testID="begin-combat"
      />
      {unrolled.length ? (
        <Text variant="caption" color="textMuted" align="center">
          {t('combat.prep.beginAnyway')}
        </Text>
      ) : null}
    </View>
  );
}

/** Plain-language summary of what each role sees during a fight. */
function WhoSeesWhat({ isGm }: { isGm: boolean }) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [open, setOpen] = useState(false);
  const lines = isGm ? ['gm1', 'gm2', 'gm3', 'gm4'] : ['player1', 'player2', 'player3'];
  return (
    <Card
      tone="sunken"
      padding={spacing.md}
      onPress={() => setOpen((o) => !o)}
      accessibilityLabel={t('combat.whoSees.title')}>
      <View style={[styles.row, { gap: spacing.sm }]}>
        <Icon name="eye-outline" color="textMuted" />
        <Text variant="bodyStrong" style={styles.flex}>
          {t('combat.whoSees.title')}
        </Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} color="textMuted" />
      </View>
      {open ? (
        <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
          {lines.map((key) => (
            <View key={key} style={[styles.row, { gap: spacing.sm, alignItems: 'flex-start' }]}>
              <Text color="accentStrong">•</Text>
              <Text color="textMuted" style={styles.flex}>
                {t(`combat.whoSees.${key}`)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

/** Step-by-step explanation of a combat round for each role. */
function HowItWorks({ isGm }: { isGm: boolean }) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [open, setOpen] = useState(false);
  const steps = isGm ? ['gm1', 'gm2', 'gm3', 'gm4', 'gm5'] : ['player1', 'player2', 'player3', 'player4'];
  return (
    <Card
      tone="sunken"
      padding={spacing.md}
      onPress={() => setOpen((o) => !o)}
      accessibilityLabel={t('combat.how.title')}>
      <View style={[styles.row, { gap: spacing.sm }]}>
        <Icon name="help-circle-outline" color="textMuted" />
        <Text variant="bodyStrong" style={styles.flex}>
          {t('combat.how.title')}
        </Text>
        <Icon name={open ? 'chevron-up' : 'chevron-down'} color="textMuted" />
      </View>
      {open ? (
        <View style={{ gap: spacing.sm, marginTop: spacing.sm }}>
          {steps.map((key, i) => (
            <View key={key} style={[styles.row, { gap: spacing.sm, alignItems: 'flex-start' }]}>
              <Text variant="bodyStrong" color="accentStrong">
                {i + 1}.
              </Text>
              <Text color="textMuted" style={styles.flex}>
                {t(`combat.how.${key}`)}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

function NpcSheet({
  target,
  combatant,
  secret,
  actions,
  onClose,
}: {
  target: 'new' | string | null;
  combatant?: Combatant;
  secret?: NpcSecret;
  actions: ReturnType<typeof useCombatActions>;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const isNew = target === 'new';
  const [form, setForm] = useState({
    name: '',
    hp: '20',
    ac: '15',
    init: '',
    notes: '',
    visible: true,
    showStatus: true,
    count: 1,
  });
  const [lastTarget, setLastTarget] = useState<string | null>(null);
  if (target !== lastTarget) {
    setLastTarget(target);
    setForm(
      isNew || !combatant || !secret
        ? { name: '', hp: '20', ac: '15', init: '', notes: '', visible: true, showStatus: true, count: 1 }
        : {
            name: combatant.name,
            hp: String(secret.hp_max),
            ac: String(secret.ac),
            init: combatant.initiative === null ? '' : String(combatant.initiative),
            notes: secret.notes,
            visible: combatant.is_visible,
            showStatus: combatant.show_status,
            count: 1,
          },
    );
  }
  if (!target) return null;

  const hp = Number(form.hp);
  const ac = Number(form.ac);
  const init = form.init === '' ? undefined : Number(form.init);
  const valid =
    form.name.trim().length > 0 &&
    Number.isInteger(hp) &&
    hp >= 1 &&
    Number.isInteger(ac) &&
    ac >= 0 &&
    ac <= 99 &&
    (init === undefined || (Number.isInteger(init) && init >= -50 && init <= 99));
  const digits = (v: string) => v.replace(/[^0-9-]/g, '').slice(0, 5);

  const save = () => {
    if (!valid) return;
    if (isNew) {
      for (let i = 0; i < form.count; i++) {
        const name = form.count > 1 ? `${form.name.trim()} ${i + 1}` : form.name.trim();
        actions.addNpc.mutate({
          name,
          hpMax: hp,
          ac,
          initiative: init,
          notes: form.notes,
          visible: form.visible,
          showStatus: form.showStatus,
        });
      }
    } else if (combatant) {
      actions.updateNpc.mutate({
        combatantId: combatant.id,
        name: form.name.trim(),
        hpMax: hp,
        ac,
        notes: form.notes,
        visible: form.visible,
        showStatus: form.showStatus,
      });
      if (init !== undefined && init !== combatant.initiative)
        actions.setInitiative.mutate({ combatantId: combatant.id, initiative: init });
    }
    haptic('success');
    onClose();
  };

  const npcConds = resolveConditions(npcConditions(secret)).active;

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={isNew ? t('combat.addNpc') : t('combat.editNpc')}
      footer={
        <Button
          style={styles.grow}
          icon="check"
          label={isNew ? t('common.add') : t('common.save')}
          disabled={!valid}
          onPress={save}
        />
      }>
      <TextField
        label={t('common.name')}
        value={form.name}
        onChangeText={(name) => setForm({ ...form, name })}
        maxLength={56}
        autoFocus={isNew}
      />
      <View style={[styles.row, { gap: 8 }]}>
        <View style={styles.flex}>
          <TextField
            label={t('combat.hpMax')}
            value={form.hp}
            onChangeText={(v) => setForm({ ...form, hp: digits(v) })}
            keyboardType="number-pad"
          />
        </View>
        <View style={styles.flex}>
          <TextField
            label={t('sheet.ac')}
            value={form.ac}
            onChangeText={(v) => setForm({ ...form, ac: digits(v) })}
            keyboardType="number-pad"
          />
        </View>
        <View style={styles.flex}>
          <TextField
            label={t('combat.initiative')}
            value={form.init}
            onChangeText={(v) => setForm({ ...form, init: digits(v) })}
            keyboardType="numbers-and-punctuation"
            placeholder="—"
          />
        </View>
      </View>
      {isNew ? (
        <Stepper
          label={t('combat.howMany')}
          value={form.count}
          onChange={(count) => setForm({ ...form, count })}
          min={1}
          max={8}
        />
      ) : null}
      <Toggle
        icon="eye-outline"
        label={t('combat.visible')}
        description={t('combat.visibleHint')}
        value={form.visible}
        onChange={(visible) => setForm({ ...form, visible })}
      />
      <Toggle
        icon="heart-half-full"
        label={t('combat.showStatus')}
        description={t('combat.showStatusHint')}
        value={form.showStatus}
        onChange={(showStatus) => setForm({ ...form, showStatus })}
      />
      <TextField
        label={t('combat.gmNotes')}
        value={form.notes}
        onChangeText={(notes) => setForm({ ...form, notes })}
        multiline
        maxLength={4000}
      />
      {!isNew && combatant ? (
        <ConditionsBar
          active={npcConds}
          editable
          onSet={(c) =>
            actions.setNpcCondition.mutate({
              combatantId: combatant.id,
              condition: c.condition,
              value: c.value,
              duration: c.duration,
            })
          }
          onRemove={(condition) =>
            actions.removeNpcCondition.mutate({ combatantId: combatant.id, condition })
          }
        />
      ) : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  flex: { flex: 1 },
  grow: { flex: 1 },
  init: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
