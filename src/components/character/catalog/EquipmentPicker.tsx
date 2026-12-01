import type { TFunction } from 'i18next';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { traitLabel } from '@/i18n/pf2eTerms';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { Card, Chip, EmptyState, IconButton, Text } from '@/components/ui';
import { InlineEntry } from '@/components/compendium/InlineEntry';
import { useEquipmentCatalog } from '@/features/catalog/api';
import {
  formatPrice,
  type CatalogArmor,
  type CatalogGear,
  type CatalogItem,
  type CatalogShield,
  type CatalogWeapon,
  type EquipmentKind,
} from '@/rules/data/catalog';
import { useTheme } from '@/theme/ThemeProvider';

import { CatalogFilters, matches, passesRarity, usePaged, type RarityFilter } from './CatalogFilters';

const KINDS: EquipmentKind[] = ['weapons', 'armor', 'shields', 'gear'];

interface EquipmentPickerProps {
  onAdd: (kind: EquipmentKind, item: CatalogItem) => void;
  /** Money left in copper pieces; items above it are marked. Null = no budget. */
  budgetLeft?: number | null;
  /** Hide items above this level (starting gear). */
  maxLevel?: number;
}

/** Searchable list of base weapons, armor, shields and gear. */
export function EquipmentPicker({ onAdd, budgetLeft = null, maxLevel }: EquipmentPickerProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const catalog = useEquipmentCatalog();
  const [kind, setKind] = useState<EquipmentKind>('weapons');
  const [query, setQuery] = useState('');
  const [rarity, setRarity] = useState<RarityFilter>('common');

  const filtered = useMemo(() => {
    const list = (catalog.data?.[kind] ?? []) as readonly CatalogItem[];
    return list.filter((item) => {
      if (maxLevel !== undefined && item.level > maxLevel) return false;
      if (!passesRarity(rarity, item.rarity)) return false;
      if (!query) return true;
      const extra =
        kind === 'weapons'
          ? `${(item as CatalogWeapon).group} ${(item as CatalogWeapon).traits.join(' ')}`
          : kind === 'armor'
            ? `${(item as CatalogArmor).category} ${(item as CatalogArmor).group}`
            : '';
      return matches(query, item.name, extra);
    });
  }, [catalog.data, kind, rarity, query, maxLevel]);
  const { visible, more, reset } = usePaged(filtered, 25);

  return (
    <View style={{ gap: spacing.md }}>
      <View
        style={styles.meta}
        accessibilityRole="radiogroup"
        accessibilityLabel={t('catalog.equipmentKind')}>
        {KINDS.map((v) => (
          <Chip
            key={v}
            label={t(`catalog.kinds.${v}`)}
            selected={kind === v}
            onPress={() => {
              setKind(v);
              reset();
            }}
          />
        ))}
      </View>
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
        placeholder={t(`catalog.placeholders.${kind}`)}
      />
      {catalog.isPending ? (
        <ActivityIndicator accessibilityLabel={t('common.loading')} />
      ) : catalog.isError ? (
        <EmptyState tone="danger" icon="cloud-alert" title={t('errors.loadFailed')} />
      ) : filtered.length === 0 ? (
        <EmptyState icon="magnify-close" title={t('catalog.empty')} message={t('catalog.emptyHint')} />
      ) : (
        <>
          {visible.map((item) => (
            <ItemRow
              key={item.id}
              kind={kind}
              item={item}
              affordable={budgetLeft === null || item.price <= budgetLeft}
              onAdd={() => onAdd(kind, item)}
            />
          ))}
          {more}
        </>
      )}
    </View>
  );
}

/** "1 po 5 pp" in the active language. */
export function usePriceLabel() {
  const { t } = useTranslation();
  return (cp: number) => {
    if (cp === 0) return t('catalog.free');
    const p = formatPrice(cp);
    return [
      p.gp ? t('catalog.gp', { count: p.gp }) : '',
      p.sp ? t('catalog.sp', { count: p.sp }) : '',
      p.cp ? t('catalog.cp', { count: p.cp }) : '',
    ]
      .filter(Boolean)
      .join(' ');
  };
}

function statsOf(kind: EquipmentKind, item: CatalogItem, t: TFunction): string[] {
  switch (kind) {
    case 'weapons': {
      const w = item as CatalogWeapon;
      return [
        `1d${w.die} ${w.type}`,
        t(`rules.weaponCategories.${w.category}`),
        w.range ? t('catalog.range', { range: w.range }) : '',
        w.hands === 2 ? t('catalog.twoHands') : '',
      ].filter(Boolean);
    }
    case 'armor': {
      const a = item as CatalogArmor;
      return [
        t('catalog.acBonus', { value: a.ac }),
        t(`rules.armorCategories.${a.category}`),
        a.dexCap !== null ? t('catalog.dexCap', { value: a.dexCap }) : '',
        a.strength ? t('catalog.strength', { value: a.strength }) : '',
      ].filter(Boolean);
    }
    case 'shields': {
      const s = item as CatalogShield;
      return [
        t('catalog.acBonus', { value: s.ac }),
        t('catalog.hardness', { value: s.hardness }),
        t('catalog.shieldHp', { value: s.hp }),
      ];
    }
    default: {
      const g = item as CatalogGear;
      return [
        g.kind === 'consumable' ? t('catalog.consumable') : '',
        g.level ? t('common.levelShort', { level: g.level }) : '',
      ].filter(Boolean);
    }
  }
}

function ItemRow({
  kind,
  item,
  affordable,
  onAdd,
}: {
  kind: EquipmentKind;
  item: CatalogItem;
  affordable: boolean;
  onAdd: () => void;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const price = usePriceLabel();
  const [open, setOpen] = useState(false);
  const traits =
    kind === 'weapons'
      ? (item as CatalogWeapon).traits
      : kind === 'armor'
        ? (item as CatalogArmor).traits
        : [];
  return (
    <Card padding={spacing.md} onPress={onAdd} accessibilityLabel={`${item.name}, ${price(item.price)}`}>
      <View style={[styles.row, { gap: spacing.sm }]}>
        <View style={styles.flex}>
          <Text variant="bodyStrong">{item.name}</Text>
          <Text variant="caption" color="textMuted">
            {statsOf(kind, item, t).join(' · ')}
          </Text>
          <View style={styles.meta}>
            <Chip size="sm" tone={affordable ? 'accent' : 'danger'} icon="cash" label={price(item.price)} />
            <Chip
              size="sm"
              icon="weight"
              label={item.bulk === 0.1 ? 'L' : item.bulk ? String(item.bulk) : '—'}
            />
            {item.rarity !== 'common' ? (
              <Chip size="sm" tone="arcane" label={t(`rules.rarity.${item.rarity}`)} />
            ) : null}
            {traits.slice(0, 3).map((trait) => (
              <Chip key={trait} size="sm" label={traitLabel(trait)} />
            ))}
          </View>
        </View>
        <IconButton
          label={t('catalog.readRules', { name: item.name })}
          icon={open ? 'book-open-variant' : 'book-outline'}
          onPress={() => setOpen((o) => !o)}
        />
        <IconButton
          icon="plus"
          variant="filled"
          label={t('catalog.add', { name: item.name })}
          onPress={onAdd}
        />
      </View>
      {open ? <InlineEntry kind="items" id={item.id} /> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1, gap: 4 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
