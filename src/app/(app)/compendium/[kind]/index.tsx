import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import {
  CatalogFilters,
  passesRarity,
  usePaged,
  type RarityFilter,
} from '@/components/character/catalog/CatalogFilters';
import { CompendiumRow } from '@/components/compendium/CompendiumRow';
import { Chip, EmptyState, Screen, Stepper, Text } from '@/components/ui';
import { searchRows, useCompendiumIndex } from '@/features/compendium/api';
import {
  isCompendiumKind,
  type AnyRow,
  type CompendiumKind,
  type CreatureRow,
  type FeatRow,
  type ItemRow,
  type SpellRow,
} from '@/features/compendium/types';
import { useTheme } from '@/theme/ThemeProvider';

const LEVELED: CompendiumKind[] = ['creatures', 'feats', 'items'];
const TRADITIONS = ['arcane', 'divine', 'occult', 'primal'] as const;
const FEAT_TYPES = ['ancestry', 'class', 'skill', 'general', 'archetype', 'other'] as const;
const ITEM_TYPES = ['weapon', 'armor', 'shield', 'consumable', 'equipment', 'other'] as const;
type SpellRank = 'all' | 'cantrip' | 'focus' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10';
const SPELL_RANKS: SpellRank[] = [
  'all',
  'cantrip',
  'focus',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
];

function featType(row: FeatRow): (typeof FEAT_TYPES)[number] {
  if (row.ty === 'class' && row.t?.includes('archetype')) return 'archetype';
  return row.ty === 'ancestry' || row.ty === 'class' || row.ty === 'skill' || row.ty === 'general'
    ? row.ty
    : 'other';
}
function itemType(row: ItemRow): (typeof ITEM_TYPES)[number] {
  if (row.ty === 'ammo') return 'consumable';
  return (ITEM_TYPES as readonly string[]).includes(row.ty)
    ? (row.ty as (typeof ITEM_TYPES)[number])
    : 'other';
}

/** One compendium category: search, filters and a paged list. */
export default function CompendiumListScreen() {
  const params = useLocalSearchParams<{ kind: string; q?: string }>();
  const kind: CompendiumKind = isCompendiumKind(params.kind) ? params.kind : 'creatures';
  const { t } = useTranslation();
  const router = useRouter();
  const { spacing } = useTheme();
  const index = useCompendiumIndex(kind);
  const [query, setQuery] = useState(params.q ?? '');
  const [rarity, setRarity] = useState<RarityFilter>('all');
  const [minLevel, setMinLevel] = useState(kind === 'creatures' ? -1 : 0);
  const [maxLevel, setMaxLevel] = useState(kind === 'creatures' ? 25 : 20);
  const [tradition, setTradition] = useState<string | null>(null);
  const [rank, setRank] = useState<SpellRank>('all');
  const [type, setType] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const rows = (index.data ?? []) as readonly AnyRow[];
    const kept = rows.filter((row) => {
      if (!passesRarity(rarity, row.r ?? 'common')) return false;
      if (LEVELED.includes(kind)) {
        const level = (row as CreatureRow).l;
        if (level < minLevel || level > maxLevel) return false;
      }
      if (kind === 'spells') {
        const s = row as SpellRow;
        if (tradition && !s.tr?.includes(tradition)) return false;
        if (rank === 'cantrip' && !s.c) return false;
        if (rank === 'focus' && !s.f) return false;
        if (rank !== 'all' && rank !== 'cantrip' && rank !== 'focus' && (s.c || s.l !== Number(rank)))
          return false;
      }
      if (kind === 'feats' && type && featType(row as FeatRow) !== type) return false;
      if (kind === 'items' && type && itemType(row as ItemRow) !== type) return false;
      return true;
    });
    if (query.trim()) return searchRows(kept, query, 5000);
    const leveled = LEVELED.includes(kind) || kind === 'spells';
    return [...kept].sort(
      (a, b) => (leveled ? (a as CreatureRow).l - (b as CreatureRow).l : 0) || a.n.localeCompare(b.n),
    );
  }, [index.data, rarity, kind, minLevel, maxLevel, tradition, rank, type, query]);
  const { visible, more, reset } = usePaged(filtered, 40);
  const set =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      fn(v);
      reset();
    };

  return (
    <Screen>
      <Stack.Screen options={{ title: t(`compendium.kinds.${kind}`) }} />
      <CatalogFilters
        query={query}
        onQuery={set(setQuery)}
        rarity={rarity}
        onRarity={set(setRarity)}
        placeholder={t(`compendium.placeholders.${kind}`)}
      />

      {kind === 'spells' ? (
        <>
          <View style={styles.chips}>
            {TRADITIONS.map((tr) => (
              <Chip
                key={tr}
                size="sm"
                label={t(`rules.traditions.${tr}`)}
                selected={tradition === tr}
                onPress={() => set(setTradition)(tradition === tr ? null : tr)}
              />
            ))}
          </View>
          <View style={styles.chips}>
            {SPELL_RANKS.map((r) => (
              <Chip
                key={r}
                size="sm"
                label={
                  r === 'all'
                    ? t('catalog.allRarities')
                    : r === 'cantrip' || r === 'focus'
                      ? t(`compendium.rank.${r}`)
                      : r
                }
                selected={rank === r}
                onPress={() => set(setRank)(r)}
              />
            ))}
          </View>
        </>
      ) : null}

      {kind === 'feats' || kind === 'items' ? (
        <View style={styles.chips}>
          {(kind === 'feats' ? FEAT_TYPES : ITEM_TYPES).map((ty) => (
            <Chip
              key={ty}
              size="sm"
              label={t(`compendium.${kind === 'feats' ? 'featTypes' : 'itemTypes'}.${ty}`)}
              selected={type === ty}
              onPress={() => set(setType)(type === ty ? null : ty)}
            />
          ))}
        </View>
      ) : null}

      {LEVELED.includes(kind) ? (
        <View style={{ gap: spacing.xs }}>
          <Stepper
            compact
            label={t('compendium.minLevel')}
            value={minLevel}
            onChange={set(setMinLevel)}
            min={kind === 'creatures' ? -1 : 0}
            max={maxLevel}
          />
          <Stepper
            compact
            label={t('compendium.maxLevel')}
            value={maxLevel}
            onChange={set(setMaxLevel)}
            min={minLevel}
            max={kind === 'creatures' ? 25 : 28}
          />
        </View>
      ) : null}

      {index.isPending ? (
        <ActivityIndicator accessibilityLabel={t('common.loading')} />
      ) : index.isError ? (
        <EmptyState
          tone="danger"
          icon="cloud-alert"
          title={t('compendium.loadFailed')}
          action={{ label: t('common.retry'), icon: 'refresh', onPress: () => void index.refetch() }}
        />
      ) : filtered.length === 0 ? (
        <EmptyState icon="magnify-close" title={t('catalog.empty')} message={t('catalog.emptyHint')} />
      ) : (
        <>
          <Text variant="caption" color="textMuted">
            {t('catalog.results', { count: filtered.length })}
          </Text>
          {visible.map((row) => (
            <CompendiumRow
              key={row.id}
              kind={kind}
              row={row}
              onPress={() =>
                router.push({ pathname: '/compendium/[kind]/[id]', params: { kind, id: row.id } })
              }
            />
          ))}
          {more}
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
