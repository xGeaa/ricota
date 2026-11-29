import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card, Chip, EmptyState, Icon, Text } from '@/components/ui';
import type { LocalRoll, SharedRoll } from '@/features/dice/api';
import type { DegreeOfSuccess } from '@/rules/types';
import { useTheme } from '@/theme/ThemeProvider';

interface Entry {
  id: string;
  who?: string;
  label: string;
  expression: string;
  total: number;
  natural: number | null;
  degree: DegreeOfSuccess | null;
  dc: number | null;
  secret?: boolean;
  at: string;
}

export const fromLocal = (r: LocalRoll): Entry => ({
  id: r.id,
  label: r.label,
  expression: r.expression,
  total: r.total,
  natural: r.natural,
  degree: r.degree,
  dc: r.dc,
  at: new Date(r.at).toISOString(),
});

export const fromShared = (r: SharedRoll): Entry => {
  const results = Array.isArray(r.results) ? (r.results as { sides?: number; value?: number }[]) : [];
  const d20 = results.filter((x) => x.sides === 20);
  return {
    id: r.id,
    who: r.profile?.display_name,
    label: r.label,
    expression: r.expression,
    total: r.total,
    natural: d20.length === 1 ? (d20[0]?.value ?? null) : null,
    degree: (r.degree as DegreeOfSuccess | null) ?? null,
    dc: r.dc,
    secret: r.is_secret,
    at: r.created_at,
  };
};

export function RollHistory({ entries, emptyMessage }: { entries: Entry[]; emptyMessage: string }) {
  const { t, i18n } = useTranslation();
  const { spacing } = useTheme();
  if (entries.length === 0)
    return <EmptyState icon="dice-multiple-outline" title={t('dice.historyEmpty')} message={emptyMessage} />;
  const time = new Intl.DateTimeFormat(i18n.language, { hour: '2-digit', minute: '2-digit' });

  return (
    <View style={{ gap: spacing.sm }}>
      {entries.map((e) => (
        <Card
          key={e.id}
          padding={spacing.md}
          accessibilityLabel={t('dice.resultA11y', { total: e.total, expression: e.expression })}>
          <View style={[styles.row, { gap: spacing.md }]}>
            <View style={styles.total}>
              <Text
                variant="statSmall"
                color={e.natural === 20 ? 'accentStrong' : e.natural === 1 ? 'danger' : 'text'}>
                {e.total}
              </Text>
            </View>
            <View style={styles.body}>
              <Text variant="bodyStrong" numberOfLines={1}>
                {e.label || e.expression}
              </Text>
              <Text variant="caption" color="textMuted" numberOfLines={1}>
                {[e.who, e.label ? e.expression : null, time.format(new Date(e.at))]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            </View>
            {e.secret ? <Icon name="eye-off-outline" size={18} color="textSubtle" /> : null}
            {e.degree ? (
              <Chip
                size="sm"
                tone={
                  e.degree === 'critical_success' ? 'accent' : e.degree === 'success' ? 'success' : 'danger'
                }
                label={t(`dice.degreesShort.${e.degree}`)}
              />
            ) : null}
          </View>
        </Card>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  total: { width: 52, alignItems: 'center' },
  body: { flex: 1, gap: 2 },
});
