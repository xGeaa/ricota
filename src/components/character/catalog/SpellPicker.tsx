import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { InlineEntry } from '@/components/compendium/InlineEntry';
import { ACTION_GLYPH } from '@/components/compendium/EntryView';
import { Card, Chip, EmptyState, IconButton, Text } from '@/components/ui';
import { searchRows, useCompendiumIndex } from '@/features/compendium/api';
import type { SpellRow } from '@/features/compendium/types';
import type { Tradition } from '@/rules/types';
import { useTheme } from '@/theme/ThemeProvider';

import { CatalogFilters, passesRarity, usePaged, type RarityFilter } from './CatalogFilters';

type RankFilter = 'all' | 'cantrip' | 'focus' | number;

/** Spells from the compendium, filtered by tradition and rank. */
export function SpellPicker({
  tradition,
  maxRank,
  taken,
  onPick,
}: {
  tradition: Tradition | null;
  maxRank: number;
  /** Compendium ids already on the sheet. */
  taken: ReadonlySet<string>;
  onPick: (row: SpellRow) => void;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const index = useCompendiumIndex('spells');
  const [query, setQuery] = useState('');
  const [rarity, setRarity] = useState<RarityFilter>('common');
  const [trad, setTrad] = useState<string | null>(tradition);
  const [rank, setRank] = useState<RankFilter>('all');

  const filtered = useMemo(() => {
    const rows = (index.data ?? []).filter((s) => {
      if (s.ri) return false;
      if (!passesRarity(rarity, s.r ?? 'common')) return false;
      if (trad && !s.f && !s.tr?.includes(trad)) return false;
      if (rank === 'cantrip') return !!s.c;
      if (rank === 'focus') return !!s.f;
      if (typeof rank === 'number') return !s.c && !s.f && s.l === rank;
      return s.c || s.l <= maxRank;
    });
    return query.trim()
      ? searchRows(rows, query, 2000)
      : [...rows].sort((a, b) => a.l - b.l || a.n.localeCompare(b.n));
  }, [index.data, rarity, trad, rank, maxRank, query]);
  const { visible, more, reset } = usePaged(filtered, 25);

  return (
    <View style={{ gap: spacing.md }}>
      <CatalogFilters
        query={query}
        onQuery={(q) => {
          setQuery(q);
          reset();
        }}
        rarity={rarity}
        onRarity={(r) => {
          setRarity(r);
          reset();
        }}
        placeholder={t('compendium.placeholders.spells')}
      />
      <View style={styles.chips}>
        {(['arcane', 'divine', 'occult', 'primal'] as const).map((tr) => (
          <Chip
            key={tr}
            size="sm"
            label={t(`rules.traditions.${tr}`)}
            selected={trad === tr}
            onPress={() => {
              setTrad(trad === tr ? null : tr);
              reset();
            }}
          />
        ))}
      </View>
      <View style={styles.chips}>
        {(
          ['all', 'cantrip', ...Array.from({ length: maxRank }, (_, i) => i + 1), 'focus'] as RankFilter[]
        ).map((r) => (
          <Chip
            key={String(r)}
            size="sm"
            label={
              r === 'all'
                ? t('catalog.allRarities')
                : typeof r === 'number'
                  ? String(r)
                  : t(`compendium.rank.${r}`)
            }
            selected={rank === r}
            onPress={() => {
              setRank(r);
              reset();
            }}
          />
        ))}
      </View>
      {index.isPending ? (
        <ActivityIndicator accessibilityLabel={t('common.loading')} />
      ) : filtered.length === 0 ? (
        <EmptyState icon="magnify-close" title={t('catalog.empty')} message={t('catalog.emptyHint')} />
      ) : (
        <>
          <Text variant="caption" color="textMuted">
            {t('catalog.results', { count: filtered.length })}
          </Text>
          {visible.map((s) => (
            <SpellRowCard key={s.id} spell={s} taken={taken.has(s.id)} onPick={() => onPick(s)} />
          ))}
          {more}
        </>
      )}
    </View>
  );
}

function SpellRowCard({ spell, taken, onPick }: { spell: SpellRow; taken: boolean; onPick: () => void }) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [open, setOpen] = useState(false);
  const label = spell.c
    ? t('compendium.cantripRank', { rank: spell.l })
    : spell.f
      ? t('compendium.focusRank', { rank: spell.l })
      : t('compendium.spellRank', { rank: spell.l });
  return (
    <Card padding={spacing.md} tone={taken ? 'accent' : 'default'}>
      <View style={[styles.row, { gap: spacing.sm }]}>
        <View style={styles.flex}>
          <Text variant="bodyStrong">
            {spell.n}
            {spell.a && ACTION_GLYPH[spell.a] ? (
              <Text color="accentStrong">{`  ${ACTION_GLYPH[spell.a]}`}</Text>
            ) : null}
          </Text>
          <Text variant="caption" color="textMuted">
            {[label, spell.tr?.map((x) => t(`rules.traditions.${x}`, { defaultValue: x })).join(', ')]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </View>
        <IconButton
          icon={open ? 'book-open-variant' : 'book-outline'}
          label={t('catalog.readRules', { name: spell.n })}
          onPress={() => setOpen((o) => !o)}
        />
        <IconButton
          icon={taken ? 'check' : 'plus'}
          variant={taken ? 'plain' : 'filled'}
          color={taken ? 'success' : undefined}
          disabled={taken}
          label={taken ? t('catalog.alreadyTaken') : t('catalog.add', { name: spell.n })}
          onPress={onPick}
        />
      </View>
      {open ? <InlineEntry kind="spells" id={spell.id} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
});
