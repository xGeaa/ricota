import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { ConnectionBadge } from '@/components/app/ConnectionBadge';
import { CampaignSettings, InviteCard, PlayerInfo } from '@/components/campaign/CampaignSettings';
import { EventLog } from '@/components/campaign/EventLog';
import { GmNotes } from '@/components/campaign/GmNotes';
import { PartyCard } from '@/components/campaign/PartyCard';
import { InitiativeTracker } from '@/components/combat/InitiativeTracker';
import { DiceRoller } from '@/components/dice/DiceRoller';
import { fromShared, RollHistory } from '@/components/dice/RollHistory';
import {
  Button,
  Card,
  EmptyState,
  Icon,
  Screen,
  Section,
  SkeletonCard,
  Tabs,
  Text,
  useMotionReduced,
  type TabItem,
} from '@/components/ui';
import { useUserId } from '@/features/auth/session';
import { useCampaign, useCampaignMembers } from '@/features/campaigns/api';
import { useActiveEncounter, useCombatActions, useCombatants } from '@/features/combat/api';
import { useCampaignRolls } from '@/features/dice/api';
import { useCampaignRealtime } from '@/features/realtime/useCampaignRealtime';
import { useTurnAlerts } from '@/features/realtime/useTurnAlerts';
import { toAppError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';
import { breakpoints } from '@/theme/tokens';

type TabKey = 'table' | 'initiative' | 'dice' | 'log' | 'notes' | 'settings' | 'info';

export default function CampaignScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const router = useRouter();
  const { spacing } = useTheme();
  const { width } = useWindowDimensions();
  const still = useMotionReduced();
  const userId = useUserId();
  const campaign = useCampaign(id);
  const members = useCampaignMembers(id);
  const encounter = useActiveEncounter(id);
  const combatants = useCombatants(encounter.data?.id);
  const rolls = useCampaignRolls(id);
  const combatActions = useCombatActions(id, encounter.data?.id);
  const isGm = !!campaign.data && campaign.data.gm_id === userId;
  const [tab, setTab] = useState<TabKey>('table');

  const characterIds = useMemo(
    () => (members.data ?? []).flatMap((m) => (m.character ? [m.character.id] : [])),
    [members.data],
  );
  const myCharacterIds = useMemo(
    () => (members.data ?? []).flatMap((m) => (m.user_id === userId && m.character ? [m.character.id] : [])),
    [members.data, userId],
  );

  useCampaignRealtime({ campaignId: id, isGm, characterIds, enabled: campaign.isSuccess });
  useTurnAlerts(encounter.data, combatants.data, myCharacterIds);

  if (campaign.isPending || members.isPending) {
    return (
      <Screen>
        <SkeletonCard lines={1} />
        <SkeletonCard lines={3} />
      </Screen>
    );
  }

  if (campaign.isError || !campaign.data) {
    const notFound = toAppError(campaign.error).code === 'not_found';
    return (
      <Screen>
        <EmptyState
          tone="danger"
          icon={notFound ? 'door-closed-lock' : 'cloud-alert'}
          title={notFound ? t('campaigns.goneTitle') : t('errors.loadFailed')}
          message={notFound ? t('campaigns.goneMessage') : t(toAppError(campaign.error).key)}
          action={{
            label: t('common.back'),
            icon: 'arrow-left',
            onPress: () => router.replace('/campaigns'),
          }}
        />
      </Screen>
    );
  }

  const data = campaign.data;
  const memberList = members.data ?? [];
  const party = memberList.filter((m) => m.character);
  const currentCharacter = combatants.data?.find(
    (c) => c.id === encounter.data?.current_combatant_id,
  )?.character_id;
  const myTurnCharacter =
    !isGm &&
    encounter.data &&
    encounter.data.round > 0 &&
    currentCharacter &&
    myCharacterIds.includes(currentCharacter)
      ? currentCharacter
      : null;
  const columns = width >= breakpoints.wide ? 3 : width >= breakpoints.tablet ? 2 : 1;

  const tabs: TabItem<TabKey>[] = isGm
    ? [
        { key: 'table', label: t('gm.tabs.table'), icon: 'view-grid-outline' },
        { key: 'initiative', label: t('gm.tabs.initiative'), icon: 'sword-cross' },
        { key: 'dice', label: t('gm.tabs.dice'), icon: 'dice-d20-outline' },
        { key: 'log', label: t('gm.tabs.log'), icon: 'script-text-outline' },
        { key: 'notes', label: t('gm.tabs.notes'), icon: 'notebook-outline' },
        { key: 'settings', label: t('gm.tabs.settings'), icon: 'cog-outline' },
      ]
    : [
        { key: 'table', label: t('gm.tabs.party'), icon: 'account-group-outline' },
        { key: 'initiative', label: t('gm.tabs.initiative'), icon: 'sword-cross' },
        { key: 'dice', label: t('gm.tabs.dice'), icon: 'dice-d20-outline' },
        { key: 'info', label: t('gm.tabs.info'), icon: 'information-outline' },
      ];

  const openSheet = (characterId: string) =>
    router.push({ pathname: '/campaign/[id]/sheet/[characterId]', params: { id, characterId } });

  const tableView = (
    <View style={{ gap: spacing.md }}>
      {party.length === 0 ? (
        isGm ? (
          <>
            <EmptyState
              icon="account-group-outline"
              title={t('gm.emptyTable')}
              message={t('gm.emptyTableHint')}
            />
            <InviteCard campaign={data} />
          </>
        ) : (
          <EmptyState icon="account-group-outline" title={t('gm.emptyTable')} />
        )
      ) : (
        <View style={[styles.grid, { gap: spacing.md }]}>
          {party.map((m) =>
            m.character ? (
              <View key={m.user_id} style={{ width: columns === 1 ? '100%' : `${100 / columns - 2}%` }}>
                <PartyCard
                  row={m.character}
                  playerName={m.profile?.display_name}
                  editable={isGm || m.user_id === userId}
                  isCurrentTurn={currentCharacter === m.character.id}
                  onOpen={() => (m.character ? openSheet(m.character.id) : undefined)}
                />
              </View>
            ) : null,
          )}
        </View>
      )}
    </View>
  );

  const body =
    tab === 'table' ? (
      tableView
    ) : tab === 'initiative' ? (
      <InitiativeTracker
        campaignId={id}
        encounter={encounter.data}
        isGm={isGm}
        myCharacterIds={myCharacterIds}
        partySize={party.length}
      />
    ) : tab === 'dice' ? (
      <View style={{ gap: spacing.lg }}>
        <DiceRoller campaignId={id} isGm={isGm} characterId={myCharacterIds[0] ?? null} />
        <Section title={t('dice.tableHistory')}>
          <RollHistory
            entries={(rolls.data ?? []).map(fromShared)}
            emptyMessage={t('dice.historyEmptyTable')}
          />
        </Section>
      </View>
    ) : tab === 'log' ? (
      <EventLog campaignId={id} />
    ) : tab === 'notes' ? (
      <GmNotes campaignId={id} />
    ) : tab === 'settings' ? (
      <CampaignSettings campaign={data} members={memberList} />
    ) : (
      <PlayerInfo
        campaign={data}
        members={memberList}
        onChangeCharacter={() =>
          router.push({ pathname: '/campaign/join', params: { code: data.invite_code } })
        }
      />
    );

  return (
    <Screen
      maxWidth={columns > 1 ? 1280 : 760}
      refreshing={members.isRefetching}
      onRefresh={() => {
        void members.refetch();
        void encounter.refetch();
      }}>
      <Stack.Screen options={{ title: data.name }} />
      <View style={[styles.header, { gap: spacing.sm }]}>
        <View style={styles.flex}>
          <Text variant="overline" color="accentStrong" uppercase>
            {isGm ? t('campaigns.role.gm') : t('campaigns.role.player')}
            {encounter.data
              ? ` · ${encounter.data.round > 0 ? t('combat.inCombat', { round: encounter.data.round }) : t('combat.preparingShort')}`
              : ''}
          </Text>
          <Text variant="title" numberOfLines={2} accessibilityRole="header">
            {data.name}
          </Text>
        </View>
        <ConnectionBadge />
      </View>
      {myTurnCharacter ? (
        <Card tone="accent" padding={spacing.md}>
          <View style={[styles.header, { gap: spacing.sm, alignItems: 'center' }]}>
            <Icon name="sword-cross" color="accentStrong" />
            <Text
              variant="subheading"
              color="accentStrong"
              style={styles.flex}
              accessibilityLiveRegion="polite">
              {t('combat.yourTurnBig')}
            </Text>
          </View>
          <View style={[styles.grid, { gap: spacing.sm, marginTop: spacing.sm }]}>
            <Button
              size="sm"
              variant="secondary"
              icon="card-account-details-outline"
              label={t('combat.openMySheet')}
              onPress={() => openSheet(myTurnCharacter)}
            />
            {tab !== 'initiative' ? (
              <Button
                size="sm"
                variant="secondary"
                icon="sword-cross"
                label={t('combat.seeOrder')}
                onPress={() => setTab('initiative')}
              />
            ) : null}
            <Button
              size="sm"
              icon="check-circle-outline"
              label={t('combat.endMyTurn')}
              loading={combatActions.endMyTurn.isPending}
              onPress={() => combatActions.endMyTurn.mutate(undefined)}
            />
          </View>
        </Card>
      ) : null}
      <Tabs items={tabs} value={tab} onChange={setTab} scrollable />
      <Animated.View key={tab} entering={still ? undefined : FadeIn.duration(180)}>
        {body}
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'flex-end' },
  flex: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start' },
});
