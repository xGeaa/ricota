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
  const { spacing } = useTheme();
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
      </Card>
    ) : (
      <EmptyState
        icon="shield-sword-outline"
        title={t('combat.noEncounter')}
        message={t('combat.noEncounterHint')}
      />
    );
  }

  const current = list.find((c) => c.id === encounter.current_combatant_id);
  const started = encounter.round > 0;
  const myTurn = !!current?.character_id && myCharacterIds.includes(current.character_id);

  const move = (index: number, dir: -1 | 1) => {
    const target = index + dir;
    if (target < 0 || target >= list.length) return;
    const order = list.map((c) => c.id);
    const [moved] = order.splice(index, 1);
    if (moved) order.splice(target, 0, moved);
    actions.reorder.mutate(order);
  };

  const rollFor = (c: Combatant) => {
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
      <Card tone={myTurn ? 'accent' : 'default'}>
        <View style={[styles.row, { gap: spacing.md }]}>
          <View style={styles.flex}>
            <Text variant="overline" color="accentStrong" uppercase>
              {started ? t('combat.round', { round: encounter.round }) : t('combat.preparing')}
            </Text>
            <Text variant="heading">{encounter.name || t('combat.encounter')}</Text>
            {current ? (
              <Text color={myTurn ? 'accentStrong' : 'textMuted'} accessibilityLiveRegion="polite">
                {myTurn ? t('combat.yourTurn') : t('combat.turnOf', { name: current.name })}
              </Text>
            ) : null}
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
        {isGm ? (
          <View style={[styles.wrap, { gap: spacing.sm, marginTop: spacing.md }]}>
            <Button
              size="lg"
              icon={started ? 'skip-next' : 'play'}
              label={started ? t('combat.next') : t('combat.begin')}
              disabled={list.length === 0}
              loading={actions.next.isPending || actions.begin.isPending}
              onPress={() => {
                haptic('heavy');
                if (started) actions.next.mutate(undefined);
                else actions.begin.mutate(undefined);
              }}
              style={styles.grow}
              testID="next-turn"
            />
            {pcCount < partySize ? (
              <Button
                variant="secondary"
                icon="account-multiple-plus-outline"
                label={t('combat.addParty')}
                onPress={() => actions.addAllPcs.mutate(undefined)}
              />
            ) : null}
            <Button
              variant="secondary"
              icon="skull-outline"
              label={t('combat.addNpc')}
              onPress={() => setNpcSheet('new')}
            />
          </View>
        ) : myTurn && current ? (
          <Button
            style={{ marginTop: spacing.md }}
            variant="secondary"
            icon="timer-sand"
            label={t('combat.delay')}
            onPress={() => actions.delay.mutate(current.id)}
          />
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

      <InitiativeSheet
        combatant={initiativeFor}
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
            {!c.is_visible ? <Chip size="sm" icon="eye-off-outline" label={t('combat.hidden')} /> : null}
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
            <Text variant="caption" color="textMuted" style={styles.flex}>
              {t('combat.npcStats', { hp: secret.hp_current, max: secret.hp_max, ac: secret.ac })}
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
  onClose,
  onSave,
}: {
  combatant: Combatant | null;
  onClose: () => void;
  onSave: (value: number) => void;
}) {
  const { t } = useTranslation();
  const [value, setValue] = useState(10);
  const [lastId, setLastId] = useState<string | null>(null);
  if ((combatant?.id ?? null) !== lastId) {
    setLastId(combatant?.id ?? null);
    setValue(combatant?.initiative ?? 10);
  }
  if (!combatant) return null;
  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={t('combat.setInitiativeFor', { name: combatant.name })}
      footer={
        <Button style={styles.grow} icon="check" label={t('common.save')} onPress={() => onSave(value)} />
      }>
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
    </BottomSheet>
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
