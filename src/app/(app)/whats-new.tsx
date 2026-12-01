import { useTranslation } from 'react-i18next';

import { ReleaseNoteBody } from '@/components/app/ReleaseNotes';
import { Card, Screen, Section } from '@/components/ui';
import { RELEASE_NOTES } from '@/features/changelog/notes';

export default function WhatsNewScreen() {
  const { t, i18n } = useTranslation();
  const fmt = new Intl.DateTimeFormat(i18n.language, { day: 'numeric', month: 'long', year: 'numeric' });
  return (
    <Screen scroll>
      {RELEASE_NOTES.map((note) => (
        <Section
          key={note.version}
          title={`${t('settings.version', { version: note.version })} · ${fmt.format(new Date(note.date))}`}>
          <Card>
            <ReleaseNoteBody note={note} />
          </Card>
        </Section>
      ))}
    </Screen>
  );
}
