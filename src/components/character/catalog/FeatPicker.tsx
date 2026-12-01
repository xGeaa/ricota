import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { traitLabel } from '@/i18n/pf2eTerms';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Card, Chip, EmptyState, IconButton, Text, Toggle } from '@/components/ui';
import { useFeatCatalog } from '@/features/catalog/api';
import { InlineEntry } from '@/components/compendium/InlineEntry';
import type { ActionCost, CatalogFeat, FeatType } from '@/rules/data/catalog';
import { useTheme } from '@/theme/ThemeProvider';

import { CatalogFilters, matches, passesRarity, usePaged, type RarityFilter } from './CatalogFilters';

const ACTION_GLYPH: Record<Exclude<ActionCost, null>, string> = {
  '1': '◆',
  '2': '◆◆',
  '3': '◆◆◆',
  reaction: '⟲',
  free: '◇',
};

interface FeatPickerProps {
  types: readonly FeatType[];
  /** Ancestry id plus versatile heritage id, for ancestry feats. */
  ancestryOwners: readonly string[];
  classId: string | null;
  maxLevel: number;
  /** Catalogue ids already on the character. */
  taken: ReadonlySet<string>;
  onPick: (feat: CatalogFeat) => void;
  /** Free mode: offers a switch to ignore level and ancestry/class limits. */
  allowAny?: boolean;
}

/** Searchable feat list filtered to what the character can take. */
export function FeatPicker({
  types,
  ancestryOwners,
  classId,
  maxLevel,
  taken,
  onPick,
  allowAny,
}: FeatPickerProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const catalog = useFeatCatalog();
  const [type, setType] = useState<FeatType>(types[0] ?? 'ancestry');
  const [query, setQuery] = useState('');
  const [rarity, setRarity] = useState<RarityFilter>('all');
  const [any, setAny] = useState(false);
  const activeType = types.includes(type) ? type : (types[0] ?? 'ancestry');

  const filtered = useMemo(() => {
    const all = catalog.data ?? [];
    return all.filter((f) => {
      if (f.type !== activeType) return false;
      if (!any) {
        if (f.level > maxLevel) return false;
        if (f.type === 'ancestry' && !f.owners.some((o) => ancestryOwners.includes(o))) return false;
        if (f.type === 'class' && (!classId || !f.owners.includes(classId))) return false;
      }
      if (!passesRarity(rarity, f.rarity)) return false;
      return !query || matches(query, f.name, f.traits.join(' '), f.prereqs.join(' '));
    });
  }, [catalog.data, activeType, any, maxLevel, ancestryOwners, classId, rarity, query]);
  const { visible, more, reset } = usePaged(filtered, 25);

  return (
    <View style={{ gap: spacing.md }}>
      {types.length > 1 ? (
        <View style={styles.meta} accessibilityRole="radiogroup" accessibilityLabel={t('catalog.featType')}>
          {types.map((v) => (
            <Chip
              key={v}
              label={t(`catalog.featTypes.${v}`)}
              selected={activeType === v}
              onPress={() => {
                setType(v);
                reset();
              }}
            />
          ))}
        </View>
      ) : null}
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
        placeholder={t('catalog.featPlaceholder')}
      />
      {allowAny ? (
        <Toggle
          label={t('catalog.anyFeat')}
          description={t('catalog.anyFeatHint')}
          value={any}
          onChange={(v) => {
            setAny(v);
            reset();
          }}
        />
      ) : null}
      {catalog.isPending ? (
        <ActivityIndicator accessibilityLabel={t('common.loading')} />
      ) : catalog.isError ? (
        <EmptyState tone="danger" icon="cloud-alert" title={t('errors.loadFailed')} />
      ) : filtered.length === 0 ? (
        <EmptyState icon="magnify-close" title={t('catalog.empty')} message={t('catalog.emptyHint')} />
      ) : (
        <>
          <Text variant="caption" color="textMuted">
            {t('catalog.results', { count: filtered.length })}
          </Text>
          {visible.map((f) => (
            <FeatRow key={f.id} feat={f} taken={taken.has(f.id)} onPick={() => onPick(f)} />
          ))}
          {more}
        </>
      )}
    </View>
  );
}

function FeatRow({ feat, taken, onPick }: { feat: CatalogFeat; taken: boolean; onPick: () => void }) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <Card
      padding={spacing.md}
      tone={taken ? 'accent' : 'default'}
      onPress={taken ? undefined : onPick}
      accessibilityLabel={`${feat.name}, ${t('common.levelShort', { level: feat.level })}`}
      accessibilityHint={taken ? t('catalog.alreadyTaken') : t('catalog.tapToAdd')}>
      <View style={[styles.row, { gap: spacing.sm }]}>
        <View style={styles.flex}>
          <Text variant="bodyStrong">
            {feat.name}
            {feat.actions ? (
              <Text variant="bodyStrong" color="accentStrong">{`  ${ACTION_GLYPH[feat.actions]}`}</Text>
            ) : null}
          </Text>
          <View style={styles.meta}>
            <Chip size="sm" tone="accent" label={t('common.levelShort', { level: feat.level })} />
            {feat.rarity !== 'common' ? (
              <Chip size="sm" tone="arcane" label={t(`rules.rarity.${feat.rarity}`)} />
            ) : null}
            {feat.traits.slice(0, 3).map((trait) => (
              <Chip key={trait} size="sm" label={traitLabel(trait)} />
            ))}
          </View>
          {feat.prereqs.length ? (
            <Text variant="caption" color="textMuted">
              {t('catalog.prereqs', { list: feat.prereqs.join('; ') })}
            </Text>
          ) : null}
        </View>
        <IconButton
          icon={open ? 'book-open-variant' : 'book-outline'}
          label={t('catalog.readRules', { name: feat.name })}
          onPress={() => setOpen((o) => !o)}
        />
        <IconButton
          icon={taken ? 'check' : 'plus'}
          label={taken ? t('catalog.alreadyTaken') : t('catalog.add', { name: feat.name })}
          variant={taken ? 'plain' : 'filled'}
          color={taken ? 'success' : undefined}
          disabled={taken}
          onPress={onPick}
        />
      </View>
      {open ? <InlineEntry kind="feats" id={feat.id} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1, gap: 4 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
