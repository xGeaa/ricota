import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { BottomSheet, Button, Icon, Text } from '@/components/ui';
import { notesFor, RELEASE_NOTES, type ReleaseNote } from '@/features/changelog/notes';
import { APP_VERSION } from '@/lib/version';
import { useSettings } from '@/stores/settings';
import { useTheme } from '@/theme/ThemeProvider';

/** One version's notes as a bullet list. */
export function ReleaseNoteBody({ note }: { note: ReleaseNote }) {
  const { i18n } = useTranslation();
  const { spacing } = useTheme();
  const body = notesFor(note, i18n.language ?? 'es');
  return (
    <View style={{ gap: spacing.sm }}>
      <Text variant="subheading">{body.title}</Text>
      {body.items.map((item) => (
        <View key={item} style={{ flexDirection: 'row', gap: spacing.sm, alignItems: 'flex-start' }}>
          <Icon name="circle-small" size={18} color="accentStrong" />
          <Text style={{ flex: 1 }}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

/** "What's new?" sheet, shown once after the app updates to a version with notes. */
export function WhatsNewSheet() {
  const { t } = useTranslation();
  const router = useRouter();
  const lastSeen = useSettings((s) => s.lastSeenVersion);
  const setLastSeen = useSettings((s) => s.setLastSeenVersion);
  const [hydrated, setHydrated] = useState(() => useSettings.persist.hasHydrated());
  useEffect(() => useSettings.persist.onFinishHydration(() => setHydrated(true)), []);

  const note = RELEASE_NOTES.find((n) => n.version === APP_VERSION);
  const visible = hydrated && !!note && lastSeen !== APP_VERSION;
  const close = () => setLastSeen(APP_VERSION);
  if (!note) return null;

  return (
    <BottomSheet
      visible={visible}
      onClose={close}
      title={t('whatsNew.title')}
      subtitle={t('whatsNew.subtitle', { version: note.version })}
      footer={
        <View style={{ gap: 8 }}>
          <Button label={t('whatsNew.close')} onPress={close} fullWidth />
          <Button
            variant="ghost"
            label={t('whatsNew.all')}
            onPress={() => {
              close();
              router.push('/whats-new');
            }}
            fullWidth
          />
        </View>
      }>
      <ReleaseNoteBody note={note} />
    </BottomSheet>
  );
}
