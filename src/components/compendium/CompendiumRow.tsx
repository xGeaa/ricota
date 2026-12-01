import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card, Chip, Icon, Text } from '@/components/ui';
import { spanishNames } from '@/features/compendium/spanishNames';
import type {
  AnyRow,
  CompendiumKind,
  CreatureRow,
  FeatRow,
  ItemRow,
  SpellRow,
} from '@/features/compendium/types';
import { useTheme } from '@/theme/ThemeProvider';

import { ACTION_GLYPH, priceText } from './EntryView';

/** One-line summary under the name, per kind. */
export function useRowMeta() {
  const { t } = useTranslation();
  return (kind: CompendiumKind, row: AnyRow): string => {
    switch (kind) {
      case 'creatures': {
        const r = row as CreatureRow;
        return [t('compendium.creatureLevel', { level: r.l }), `${r.hp} HP`, `AC ${r.ac}`].join(' · ');
      }
      case 'spells': {
        const r = row as SpellRow;
        const what = r.c
          ? t('compendium.cantripRank', { rank: r.l })
          : r.f
            ? t('compendium.focusRank', { rank: r.l })
            : r.ri
              ? t('compendium.ritualRank', { rank: r.l })
              : t('compendium.spellRank', { rank: r.l });
        return [what, r.tr?.map((x) => t(`rules.traditions.${x}`, { defaultValue: x })).join(', ')]
          .filter(Boolean)
          .join(' · ');
      }
      case 'feats': {
        const r = row as FeatRow;
        return t('compendium.featLevel', {
          level: r.l,
          type: t(`compendium.featTypes.${r.ty ?? 'general'}`, { defaultValue: r.ty ?? '' }),
        });
      }
      case 'items': {
        const r = row as ItemRow;
        return [
          t('compendium.itemLevel', {
            level: r.l,
            type: t(`compendium.itemTypes.${r.ty}`, { defaultValue: r.ty }),
          }),
          priceText(r.p),
        ].join(' · ');
      }
      default:
        return row.src ?? '';
    }
  };
}

export function CompendiumRow({
  kind,
  row,
  onPress,
  showKind,
}: {
  kind: CompendiumKind;
  row: AnyRow;
  onPress: () => void;
  showKind?: boolean;
}) {
  const { t, i18n } = useTranslation();
  const { spacing } = useTheme();
  const meta = useRowMeta();
  const spanish = (i18n.language ?? '').startsWith('es') ? spanishNames(row.n)[0] : undefined;
  const action = (row as { a?: string }).a;
  return (
    <Card padding={spacing.md} onPress={onPress} accessibilityLabel={`${row.n}, ${meta(kind, row)}`}>
      <View style={[styles.row, { gap: spacing.sm }]}>
        <View style={styles.flex}>
          <Text variant="bodyStrong">
            {row.n}
            {action && ACTION_GLYPH[action] ? (
              <Text color="accentStrong">{`  ${ACTION_GLYPH[action]}`}</Text>
            ) : null}
            {spanish ? <Text color="textMuted">{`  · ${spanish}`}</Text> : null}
          </Text>
          <Text variant="caption" color="textMuted" numberOfLines={1}>
            {showKind ? `${t(`compendium.kinds.${kind}`)} · ` : ''}
            {meta(kind, row)}
          </Text>
          {row.r && row.r !== 'common' ? (
            <View style={styles.chips}>
              <Chip size="sm" tone="arcane" label={t(`rules.rarity.${row.r}`)} />
            </View>
          ) : null}
        </View>
        <Icon name="chevron-right" color="textSubtle" />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1, gap: 2 },
  chips: { flexDirection: 'row', gap: 6, marginTop: 4 },
});
