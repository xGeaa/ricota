import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Card, Icon, Section, SkeletonCard, Text, TextField } from '@/components/ui';
import { usePrivateNotes, useSavePrivateNotes } from '@/features/characters/privateNotes';
import { toAppError } from '@/lib/errors';
import { useAutosave } from '@/lib/useAutosave';
import { toast } from '@/stores/feedback';
import { useTheme } from '@/theme/ThemeProvider';

function OwnerEditor({ characterId, initial }: { characterId: string; initial: string }) {
  const { t } = useTranslation();
  const save = useSavePrivateNotes(characterId);
  const [body, setBody] = useState(initial);
  const [persisted, setPersisted] = useState(initial);
  useAutosave(body, persisted, (v) =>
    save.mutate(v, {
      onSuccess: () => setPersisted(v),
      onError: (e) => toast(t(toAppError(e).key), { tone: 'danger' }),
    }),
  );
  return (
    <TextField
      label={t('sheet.privateNotes.label')}
      value={body}
      onChangeText={setBody}
      multiline
      maxLength={20000}
      hint={t('sheet.autosaveHint')}
    />
  );
}

/**
 * Notes only the player and the GM can read. The owner writes them; the GM
 * reads them; nobody else gets the section at all.
 */
export function PrivateNotes({ characterId, viewer }: { characterId: string; viewer: 'owner' | 'gm' }) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const notes = usePrivateNotes(characterId);
  const body = notes.data?.body ?? '';

  return (
    <Section title={t('sheet.privateNotes.title')}>
      <View style={{ gap: spacing.sm }}>
        <View style={{ flexDirection: 'row', gap: spacing.xs, alignItems: 'center' }}>
          <Icon name="lock-outline" size={16} color="textSubtle" />
          <Text variant="caption" color="textSubtle" style={{ flex: 1 }}>
            {viewer === 'owner' ? t('sheet.privateNotes.ownerHint') : t('sheet.privateNotes.gmHint')}
          </Text>
        </View>
        {notes.isPending ? (
          <SkeletonCard lines={3} />
        ) : viewer === 'owner' ? (
          <OwnerEditor characterId={characterId} initial={body} />
        ) : (
          <Card padding={spacing.md}>
            <Text color={body ? 'text' : 'textMuted'}>{body || t('sheet.privateNotes.empty')}</Text>
          </Card>
        )}
      </View>
    </Section>
  );
}
