import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { Text } from '@/components/ui';
import { useCompendiumEntry } from '@/features/compendium/api';
import type { CompendiumKind, SpellEntry } from '@/features/compendium/types';

import { Markdown } from './Markdown';

/** The rules text of an entry, shown in place inside pickers (no navigation). */
export function InlineEntry({ kind, id }: { kind: CompendiumKind; id: string }) {
  const { t } = useTranslation();
  const entry = useCompendiumEntry(kind, id);
  if (entry.isPending) return <ActivityIndicator accessibilityLabel={t('common.loading')} />;
  if (!entry.data) return <Text color="textMuted">{t('compendium.loadFailed')}</Text>;
  const spell = kind === 'spells' ? (entry.data as SpellEntry) : null;
  const facts = spell
    ? [
        spell.rng && `Range ${spell.rng}`,
        spell.area && `Area ${spell.area}`,
        spell.tgt && `Targets ${spell.tgt}`,
        spell.def && `Defense ${spell.def}`,
        spell.dur && `Duration ${spell.dur}`,
      ].filter(Boolean)
    : [];
  return (
    <View style={{ gap: 6, marginTop: 6 }}>
      {facts.length ? (
        <Text variant="caption" color="textMuted">
          {facts.join(' · ')}
        </Text>
      ) : null}
      <Markdown text={entry.data.md} muted />
    </View>
  );
}
