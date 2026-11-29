import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { SkeletonCard, Text, TextField } from '@/components/ui';
import { useGmNotes, useSaveGmNotes } from '@/features/campaigns/api';
import { useAutosave } from '@/lib/useAutosave';

function NotesEditor({ campaignId, initial }: { campaignId: string; initial: string }) {
  const { t } = useTranslation();
  const save = useSaveGmNotes(campaignId);
  const [body, setBody] = useState(initial);
  const [persisted, setPersisted] = useState(initial);
  useAutosave(body, persisted, (value) => save.mutate(value, { onSuccess: (row) => setPersisted(row.body) }));
  return (
    <>
      <TextField
        label={t('gm.notes')}
        value={body}
        onChangeText={setBody}
        multiline
        maxLength={50000}
        hint={t('gm.notesHint')}
      />
      <Text variant="caption" color={save.isError ? 'danger' : 'textSubtle'} accessibilityLiveRegion="polite">
        {save.isPending
          ? t('common.saving')
          : save.isError
            ? t('errors.saveFailed')
            : body === persisted
              ? t('common.saved')
              : t('common.unsaved')}
      </Text>
    </>
  );
}

/** Private GM notebook with autosave. Never visible to players (RLS). */
export function GmNotes({ campaignId }: { campaignId: string }) {
  const notes = useGmNotes(campaignId, true);
  if (notes.isPending) return <SkeletonCard lines={4} />;
  return <NotesEditor campaignId={campaignId} initial={notes.data?.body ?? ''} />;
}
