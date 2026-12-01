import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { ConnectionBadge } from '@/components/app/ConnectionBadge';
import { ClassEmblem } from '@/components/character/ClassEmblem';
import {
  Button,
  Card,
  EmptyState,
  Screen,
  SkeletonCard,
  Tabs,
  Text,
  PressableScale,
  useMotionReduced,
  type TabItem,
} from '@/components/ui';
import { useUserId } from '@/features/auth/session';
import {
  useCharacter,
  useCharacterState,
  useDeleteCharacter,
  useMySeats,
  useUpdateCharacter,
} from '@/features/characters/api';
import { useSheetModel } from '@/features/characters/useSheet';
import { useCharacterRealtime } from '@/features/realtime/useCharacterRealtime';
import { toAppError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { confirm, toast } from '@/stores/feedback';
import { useFlashKey } from '@/stores/flash';
import { useTheme } from '@/theme/ThemeProvider';
import { breakpoints } from '@/theme/tokens';

import { CombatTab } from './CombatTab';
import { ConditionsBar } from './Conditions';
import { FeatsTab } from './FeatsTab';
import { HpPanel } from './HpPanel';
import { InventoryTab } from './InventoryTab';
import { ProfileTab } from './ProfileTab';
import { SkillsTab } from './SkillsTab';
import { SpellsTab } from './SpellsTab';
import { StatSheet, type StatTarget } from './StatSheet';
import { StrikeSheet } from './StrikeSheet';
import { XpBar } from '@/components/character/XpBar';
import { XpSheet } from '@/components/character/XpSheet';
import type { StrikeData } from '@/rules/sheet';
import { ruleNames } from '@/i18n/names';

type TabKey = 'combat' | 'skills' | 'spells' | 'inventory' | 'feats' | 'profile';

interface CharacterSheetProps {
  characterId: string;
  /** Campaign context (GM view or party view): enables GM edits and shared rolls. */
  campaignId?: string;
  isGm?: boolean;
}

export function CharacterSheet({ characterId, campaignId, isGm = false }: CharacterSheetProps) {
  const { t } = useTranslation();
  const names = ruleNames(t);
  const router = useRouter();
  const { spacing } = useTheme();
  const { width } = useWindowDimensions();
  const still = useMotionReduced();
  const userId = useUserId();
  const query = useCharacter(characterId);
  const seats = useMySeats();
  const model = useSheetModel(query.data);
  const update = useUpdateCharacter(characterId);
  const state = useCharacterState(characterId);
  const remove = useDeleteCharacter();
  const flashKey = useFlashKey(characterId);
  const [tab, setTab] = useState<TabKey>('combat');
  const [stat, setStat] = useState<StatTarget | null>(null);
  const [strike, setStrike] = useState<{ strike: StrikeData; name: string } | null>(null);
  const [xpOpen, setXpOpen] = useState(false);
  useCharacterRealtime(characterId);

  const isOwner = !!model && model.row.owner_id === userId;
  // The GM of the table can edit every sheet seated there.
  const canEditSheet = isOwner || isGm;
  const canEditState = isOwner || isGm;
  const rollCampaign = campaignId ?? seats.data?.[characterId]?.campaignId;
  const seated = !!rollCampaign;
  // Level and XP always belong to the GM of the character's table.
  const canEditProgress = isGm;
  const wide = width >= breakpoints.tablet;

  if (query.isPending) {
    return (
      <Screen>
        <Stack.Screen options={{ title: '' }} />
        <SkeletonCard lines={3} />
        <SkeletonCard lines={4} />
      </Screen>
    );
  }

  if (query.isError || !model) {
    return (
      <Screen>
        <EmptyState
          tone="danger"
          icon="account-alert-outline"
          title={t('errors.loadFailed')}
          message={query.error ? t(toAppError(query.error).key) : undefined}
          action={{ label: t('common.retry'), icon: 'refresh', onPress: () => void query.refetch() }}
          secondaryAction={{ label: t('common.back'), onPress: () => router.back() }}
        />
      </Screen>
    );
  }

  const { row, sheet } = model;
  const choicesDone = model.character.details.choicesLevel ?? row.level;
  const pendingChoices = choicesDone < row.level;

  const askDelete = async () => {
    const ok = await confirm({
      title: t('sheet.deleteTitle', { name: row.name }),
      message: t('sheet.deleteMessage'),
      confirmLabel: t('common.delete'),
      destructive: true,
      icon: 'delete-forever-outline',
    });
    if (!ok) return;
    remove.mutate(row.id, {
      onSuccess: () => {
        haptic('warning');
        toast(t('sheet.deleted', { name: row.name }), { tone: 'info' });
        router.back();
      },
      onError: (e) => toast(t(toAppError(e).key), { tone: 'danger' }),
    });
  };

  const tabs: TabItem<TabKey>[] = [
    { key: 'combat', label: t('sheet.tabs.combat'), icon: 'sword-cross' },
    { key: 'skills', label: t('sheet.tabs.skills'), icon: 'school-outline' },
    { key: 'spells', label: t('sheet.tabs.spells'), icon: 'auto-fix' },
    { key: 'inventory', label: t('sheet.tabs.inventory'), icon: 'bag-personal-outline' },
    { key: 'feats', label: t('sheet.tabs.feats'), icon: 'star-four-points-outline' },
    { key: 'profile', label: t('sheet.tabs.profile'), icon: 'card-account-details-outline' },
  ];

  const header = (
    <Card flashKey={flashKey}>
      <View style={[styles.headerRow, { gap: spacing.md }]}>
        <ClassEmblem classId={row.class_id} level={row.level} size={60} />
        <View style={styles.flex}>
          <Text variant="title" numberOfLines={2} accessibilityRole="header">
            {row.name}
          </Text>
          <Text variant="caption" color="textMuted">
            {[
              row.heritage_id ? names.heritage(row.heritage_id) : names.ancestry(row.ancestry_id),
              t(`rules.classes.${row.class_id}.name`),
              t('common.levelShort', { level: row.level }),
            ].join(' · ')}
          </Text>
        </View>
      </View>
      <View style={[styles.headerActions, { gap: spacing.sm, marginTop: spacing.md }]}>
        <ConnectionBadge />
        {isGm && !isOwner ? (
          <Text variant="caption" color="accentStrong">
            {t('sheet.gmEditing')}
          </Text>
        ) : null}
        {canEditSheet && pendingChoices ? (
          <Button
            size="sm"
            icon="arrow-up-bold-circle-outline"
            label={t('levelUp.completeCta', { level: choicesDone + 1 })}
            onPress={() => router.push({ pathname: '/character/[id]/level-up', params: { id: row.id } })}
            testID="complete-level"
          />
        ) : canEditProgress && row.level < 20 ? (
          <Button
            size="sm"
            variant="secondary"
            icon="arrow-up-bold-circle-outline"
            label={t('levelUp.cta', { level: row.level + 1 })}
            onPress={() =>
              router.push({ pathname: '/character/[id]/level-up', params: { id: row.id, gm: '1' } })
            }
          />
        ) : null}
      </View>
      <View style={{ marginTop: spacing.md }}>
        {canEditProgress ? (
          <PressableScale
            onPress={() => setXpOpen(true)}
            accessibilityRole="button"
            accessibilityLabel={t('xp.edit')}>
            <XpBar level={row.level} experience={row.experience} />
          </PressableScale>
        ) : (
          <XpBar level={row.level} experience={row.experience} />
        )}
        {isOwner && !isGm ? (
          <Text variant="caption" color="textSubtle" style={{ marginTop: 4 }}>
            {seated ? t('xp.gmControls') : t('xp.joinToLevel')}
          </Text>
        ) : null}
      </View>
    </Card>
  );

  const live = (
    <View style={{ gap: spacing.lg }}>
      <HpPanel model={model} state={state} editable={canEditState} />
      <ConditionsBar
        active={sheet.conditions}
        editable={canEditState}
        onSet={(c) =>
          state.mutate({
            op: 'setCondition',
            condition: c.condition,
            value: c.value ?? null,
            duration: c.duration ?? null,
          })
        }
        onRemove={(condition) => state.mutate({ op: 'removeCondition', condition })}
      />
    </View>
  );

  const body = (
    <Animated.View key={tab} entering={still ? undefined : FadeIn.duration(180)}>
      {tab === 'combat' ? (
        <CombatTab
          model={model}
          canEdit={canEditSheet}
          onStat={setStat}
          onStrike={(strikeData, name) => setStrike({ strike: strikeData, name })}
          onToggleShield={(raised) => update.mutate({ shield_raised: raised })}
        />
      ) : tab === 'skills' ? (
        <SkillsTab model={model} canEdit={canEditSheet} update={update} onStat={setStat} />
      ) : tab === 'spells' ? (
        <SpellsTab model={model} canEdit={canEditSheet} update={update} state={state} onStat={setStat} />
      ) : tab === 'inventory' ? (
        <InventoryTab model={model} canEdit={canEditSheet} update={update} />
      ) : tab === 'feats' ? (
        <FeatsTab model={model} canEdit={canEditSheet} update={update} />
      ) : (
        <ProfileTab
          model={model}
          canEdit={canEditSheet}
          update={update}
          onDelete={isOwner ? () => void askDelete() : undefined}
          viewer={isOwner ? 'owner' : isGm ? 'gm' : 'other'}
        />
      )}
    </Animated.View>
  );

  return (
    <Screen maxWidth={wide ? 1180 : 760}>
      <Stack.Screen options={{ title: row.name }} />
      {header}
      {wide ? (
        <View style={[styles.columns, { gap: spacing.lg }]}>
          <View style={styles.sideColumn}>{live}</View>
          <View style={[styles.mainColumn, { gap: spacing.md }]}>
            <Tabs items={tabs} value={tab} onChange={setTab} scrollable />
            {body}
          </View>
        </View>
      ) : (
        <>
          {live}
          <Tabs items={tabs} value={tab} onChange={setTab} scrollable />
          {body}
        </>
      )}
      <StatSheet
        key={stat?.label ?? 'none'}
        target={stat}
        onClose={() => setStat(null)}
        campaignId={rollCampaign}
        characterId={isOwner ? row.id : undefined}
        isGm={isGm}
      />
      <XpSheet
        row={row}
        visible={xpOpen}
        onClose={() => setXpOpen(false)}
        campaignId={isGm ? campaignId : undefined}
        update={update}
      />
      <StrikeSheet
        key={strike?.strike.itemId ?? 'none'}
        strike={strike?.strike ?? null}
        name={strike?.name ?? ''}
        onClose={() => setStrike(null)}
        campaignId={rollCampaign}
        characterId={isOwner ? row.id : undefined}
        isGm={isGm}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center' },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  flex: { flex: 1 },
  columns: { flexDirection: 'row', alignItems: 'flex-start' },
  sideColumn: { width: 380 },
  mainColumn: { flex: 1 },
});
