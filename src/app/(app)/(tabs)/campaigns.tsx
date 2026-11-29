import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { CampaignCard } from '@/components/campaign/CampaignCard';
import { Button, EmptyState, Screen, SkeletonCard, Text, useMotionReduced } from '@/components/ui';
import { useMyCampaigns } from '@/features/campaigns/api';
import { useMyCharacters } from '@/features/characters/api';
import { toAppError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';

export default function CampaignsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { spacing } = useTheme();
  const still = useMotionReduced();
  const campaigns = useMyCampaigns();
  const characters = useMyCharacters();
  const nameOf = (id: string | null) => characters.data?.find((c) => c.id === id)?.name ?? null;

  const actions = (
    <View style={[styles.actions, { gap: spacing.sm }]}>
      <Button icon="plus" label={t('campaigns.create')} onPress={() => router.push('/campaign/new')} />
      <Button
        icon="ticket-outline"
        variant="secondary"
        label={t('campaigns.join')}
        onPress={() => router.push('/campaign/join')}
      />
    </View>
  );

  return (
    <Screen edgeTop refreshing={campaigns.isRefetching} onRefresh={() => void campaigns.refetch()}>
      <Text variant="title" accessibilityRole="header">
        {t('campaigns.title')}
      </Text>
      {actions}
      {campaigns.isPending ? (
        <>
          <SkeletonCard lines={1} />
          <SkeletonCard lines={1} />
        </>
      ) : campaigns.isError ? (
        <EmptyState
          tone="danger"
          icon="cloud-alert"
          title={t('errors.loadFailed')}
          message={t(toAppError(campaigns.error).key)}
          action={{ label: t('common.retry'), icon: 'refresh', onPress: () => void campaigns.refetch() }}
        />
      ) : campaigns.data.length === 0 ? (
        <EmptyState icon="castle" title={t('campaigns.emptyTitle')} message={t('campaigns.emptyMessage')} />
      ) : (
        <View style={{ gap: spacing.md }}>
          {campaigns.data.map((c, index) => (
            <Animated.View
              key={c.id}
              entering={
                still
                  ? undefined
                  : FadeInDown.delay(Math.min(index, 8) * 45)
                      .springify()
                      .damping(18)
              }>
              <CampaignCard
                name={c.name}
                description={c.description}
                role={c.role}
                characterName={nameOf(c.characterId)}
                onPress={() => router.push({ pathname: '/campaign/[id]', params: { id: c.id } })}
              />
            </Animated.View>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({ actions: { flexDirection: 'row', flexWrap: 'wrap' } });
