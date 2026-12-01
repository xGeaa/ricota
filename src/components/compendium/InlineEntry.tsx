import { useTranslation } from 'react-i18next';
import { ActivityIndicator, View } from 'react-native';

import { Text } from '@/components/ui';
import { phrase } from '@/i18n/pf2eTerms';
import { useCompendiumEntry } from '@/features/compendium/api';
import { useEntryTranslation } from '@/features/compendium/translation';
import type { CompendiumKind, SpellEntry } from '@/features/compendium/types';

import { Markdown } from './Markdown';

/** The rules text of an entry, shown in place inside pickers (no navigation). */
export function InlineEntry({ kind, id }: { kind: CompendiumKind; id: string }) {
  const { t } = useTranslation();
  const entry = useCompendiumEntry(kind, id);
  const translation = useEntryTranslation(kind, id, false);
  if (entry.isPending) return <ActivityIndicator accessibilityLabel={t('common.loading')} />;
  if (!entry.data) return <Text color="textMuted">{t('compendium.loadFailed')}</Text>;
  const spell = kind === 'spells' ? (entry.data as SpellEntry) : null;
  const facts = spell
    ? [
        spell.rng && `${t('compendium.labels.range')} ${phrase(spell.rng)}`,
        spell.area && `${t('compendium.labels.area')} ${phrase(spell.area)}`,
        spell.tgt && `${t('compendium.labels.targets')} ${phrase(spell.tgt)}`,
        spell.def && `${t('compendium.labels.defense')} ${phrase(spell.def)}`,
        spell.dur && `${t('compendium.labels.duration')} ${phrase(spell.dur)}`,
      ].filter(Boolean)
    : [];
  return (
    <View style={{ gap: 6, marginTop: 6 }}>
      {facts.length ? (
        <Text variant="caption" color="textMuted">
          {facts.join(' · ')}
        </Text>
      ) : null}
      <Markdown text={translation.data?.md ?? entry.data.md} muted />
    </View>
  );
}
