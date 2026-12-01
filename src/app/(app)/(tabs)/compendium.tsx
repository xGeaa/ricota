import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { CompendiumRow } from '@/components/compendium/CompendiumRow';
import { Button, Card, Chip, Icon, Screen, Section, Text, TextField, type IconName } from '@/components/ui';
import { searchRows, useAllIndexes } from '@/features/compendium/api';
import { COMPENDIUM_KINDS, type AnyRow, type CompendiumKind } from '@/features/compendium/types';
import { useFavorites } from '@/stores/favorites';
import { useTheme } from '@/theme/ThemeProvider';

export const KIND_ICONS: Record<CompendiumKind, IconName> = {
  creatures: 'skull-outline',
  spells: 'auto-fix',
  feats: 'star-four-points-outline',
  items: 'sack',
  ancestries: 'account-group-outline',
  heritages: 'family-tree',
  backgrounds: 'book-account-outline',
  deities: 'weather-sunset',
  actions: 'run-fast',
};

/** Compendium home: search everything, or browse a category. */
export default function CompendiumScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { spacing } = useTheme();
  const [query, setQuery] = useState('');
  const favorites = useFavorites((s) => s.items);
  const searching = query.trim().length >= 2;
  const indexes = useAllIndexes(searching);
  const loading = searching && indexes.some((q) => q.isPending);

  const groups = useMemo(() => {
    if (!searching) return [];
    return COMPENDIUM_KINDS.flatMap((kind, i) => {
      const rows = (indexes[i]?.data ?? []) as readonly AnyRow[];
      const hits = searchRows(rows, query, 500);
      return hits.length ? [{ kind, hits }] : [];
    });
  }, [indexes, query, searching]);

  const open = (kind: CompendiumKind, id: string) =>
    router.push({ pathname: '/compendium/[kind]/[id]', params: { kind, id } });

  return (
    <Screen edgeTop>
      <Text variant="title" accessibilityRole="header">
        {t('compendium.title')}
      </Text>
      <Text color="textMuted">{t('compendium.subtitle')}</Text>
      <TextField
        label={t('compendium.searchAll')}
        icon="magnify"
        value={query}
        onChangeText={setQuery}
        placeholder={t('compendium.searchPlaceholder')}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
        testID="compendium-search"
      />

      {searching ? (
        loading ? (
          <ActivityIndicator accessibilityLabel={t('common.loading')} />
        ) : groups.length === 0 ? (
          <Text color="textMuted">{t('catalog.empty')}</Text>
        ) : (
          groups.map(({ kind, hits }) => (
            <Section
              key={kind}
              title={`${t(`compendium.kinds.${kind}`)} (${hits.length})`}
              action={
                hits.length > 4 ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    label={t('compendium.seeAll')}
                    onPress={() =>
                      router.push({ pathname: '/compendium/[kind]', params: { kind, q: query } })
                    }
                  />
                ) : null
              }>
              <View style={{ gap: spacing.sm }}>
                {hits.slice(0, 4).map((row) => (
                  <CompendiumRow key={row.id} kind={kind} row={row} onPress={() => open(kind, row.id)} />
                ))}
              </View>
            </Section>
          ))
        )
      ) : (
        <>
          {favorites.length ? (
            <Section title={t('compendium.favorites')}>
              <View style={[styles.grid, { gap: spacing.xs }]}>
                {favorites.map((f) => (
                  <Chip
                    key={`${f.kind}-${f.id}`}
                    icon={KIND_ICONS[f.kind]}
                    label={f.name}
                    onPress={() => open(f.kind, f.id)}
                  />
                ))}
              </View>
            </Section>
          ) : null}
          <View style={[styles.grid, { gap: spacing.sm }]}>
            {COMPENDIUM_KINDS.map((kind) => (
              <Card
                key={kind}
                padding={spacing.md}
                style={styles.cell}
                onPress={() => router.push({ pathname: '/compendium/[kind]', params: { kind } })}
                accessibilityLabel={t(`compendium.kinds.${kind}`)}>
                <View style={{ gap: spacing.xs }}>
                  <Icon name={KIND_ICONS[kind]} color="accentStrong" size={28} />
                  <Text variant="subheading">{t(`compendium.kinds.${kind}`)}</Text>
                  <Text variant="caption" color="textMuted">
                    {t(`compendium.kindHints.${kind}`)}
                  </Text>
                </View>
              </Card>
            ))}
          </View>
        </>
      )}

      <Text variant="caption" color="textSubtle" align="center">
        {t('compendium.credits')}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { flexBasis: '47%', flexGrow: 1 },
});
