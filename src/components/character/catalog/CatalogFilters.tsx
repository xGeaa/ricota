import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Chip, TextField } from '@/components/ui';
import type { Rarity } from '@/rules/types';

export type RarityFilter = 'all' | Rarity;
const FILTERS: RarityFilter[] = ['all', 'common', 'uncommon', 'rare'];

/** Accent- and case-insensitive match against every word of the query. */
export function matches(query: string, ...fields: string[]): boolean {
  const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const haystack = norm(fields.join(' '));
  return norm(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}

export const passesRarity = (filter: RarityFilter, rarity: Rarity): boolean =>
  filter === 'all' || filter === rarity || (filter === 'rare' && rarity === 'unique');

interface CatalogFiltersProps {
  query: string;
  onQuery: (query: string) => void;
  rarity: RarityFilter;
  onRarity: (rarity: RarityFilter) => void;
  placeholder?: string;
}

/** Search box plus rarity chips shared by every catalogue list. */
export function CatalogFilters({ query, onQuery, rarity, onRarity, placeholder }: CatalogFiltersProps) {
  const { t } = useTranslation();
  return (
    <View style={styles.gap}>
      <TextField
        label={t('catalog.search')}
        icon="magnify"
        value={query}
        onChangeText={onQuery}
        placeholder={placeholder}
        autoCorrect={false}
        autoCapitalize="none"
        returnKeyType="search"
      />
      <View style={styles.chips} accessibilityRole="radiogroup" accessibilityLabel={t('catalog.rarity')}>
        {FILTERS.map((f) => (
          <Chip
            key={f}
            size="sm"
            label={f === 'all' ? t('catalog.allRarities') : t(`rules.rarity.${f}`)}
            selected={rarity === f}
            onPress={() => onRarity(f)}
          />
        ))}
      </View>
    </View>
  );
}

/** Shows a list in pages so long catalogues stay fast on phones. */
export function usePaged<T>(items: readonly T[], pageSize = 30) {
  const [pages, setPages] = useState(1);
  const visible = useMemo(() => items.slice(0, pages * pageSize), [items, pages, pageSize]);
  const remaining = items.length - visible.length;
  return {
    visible,
    reset: () => setPages(1),
    more: remaining > 0 ? <MoreButton remaining={remaining} onPress={() => setPages((p) => p + 1)} /> : null,
  };
}

function MoreButton({ remaining, onPress }: { remaining: number; onPress: () => void }) {
  const { t } = useTranslation();
  return (
    <Button
      variant="secondary"
      icon="chevron-down"
      label={t('catalog.showMore', { count: remaining })}
      onPress={onPress}
    />
  );
}

const styles = StyleSheet.create({
  gap: { gap: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
