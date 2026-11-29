import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View, useWindowDimensions } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

import { CharacterCard } from '@/components/character/CharacterCard';
import { Button, EmptyState, Screen, SkeletonCard, Text, useMotionReduced } from '@/components/ui';
import { useProfile } from '@/features/auth/api';
import { useMyCharacters, useMySeats } from '@/features/characters/api';
import { toAppError } from '@/lib/errors';
import { useTheme } from '@/theme/ThemeProvider';
import { breakpoints } from '@/theme/tokens';

export default function CharactersScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { spacing } = useTheme();
  const { width } = useWindowDimensions();
  const still = useMotionReduced();
  const profile = useProfile();
  const characters = useMyCharacters();
  const seats = useMySeats();
  const columns = width >= breakpoints.wide ? 3 : width >= breakpoints.tablet ? 2 : 1;

  const header = (
    <View style={styles.header}>
      <View style={styles.headerText}>
        <Text variant="caption" color="textMuted">
          {profile.data ? t('characters.greeting', { name: profile.data.display_name }) : ' '}
        </Text>
        <Text variant="title" accessibilityRole="header">
          {t('characters.title')}
        </Text>
      </View>
      {characters.data?.length ? (
        <Button icon="plus" label={t('characters.new')} onPress={() => router.push('/character/new')} />
      ) : null}
    </View>
  );

  if (characters.isPending) {
    return (
      <Screen edgeTop>
        {header}
        <SkeletonCard />
        <SkeletonCard />
      </Screen>
    );
  }

  if (characters.isError) {
    return (
      <Screen edgeTop>
        {header}
        <EmptyState
          tone="danger"
          icon="cloud-alert"
          title={t('errors.loadFailed')}
          message={t(toAppError(characters.error).key)}
          action={{ label: t('common.retry'), icon: 'refresh', onPress: () => void characters.refetch() }}
        />
      </Screen>
    );
  }

  return (
    <Screen
      edgeTop
      refreshing={characters.isRefetching}
      onRefresh={() => void characters.refetch()}
      maxWidth={1200}>
      {header}
      {characters.data.length === 0 ? (
        <EmptyState
          icon="account-plus-outline"
          title={t('characters.emptyTitle')}
          message={t('characters.emptyMessage')}
          action={{ label: t('characters.new'), icon: 'plus', onPress: () => router.push('/character/new') }}
          secondaryAction={{
            label: t('campaigns.join'),
            icon: 'ticket-outline',
            onPress: () => router.push('/campaign/join'),
          }}
        />
      ) : (
        <View style={[styles.grid, { gap: spacing.md }]}>
          {characters.data.map((row, index) => (
            <Animated.View
              key={row.id}
              entering={
                still
                  ? undefined
                  : FadeInDown.delay(Math.min(index, 8) * 45)
                      .springify()
                      .damping(18)
              }
              style={{ width: columns === 1 ? '100%' : `${100 / columns - 2}%` }}>
              <CharacterCard
                row={row}
                seatedIn={seats.data?.[row.id]?.campaignName}
                onPress={() => router.push({ pathname: '/character/[id]', params: { id: row.id } })}
              />
            </Animated.View>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 12,
    flexWrap: 'wrap',
  },
  headerText: { flex: 1, minWidth: 180 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start' },
});
