import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Markdown } from '@/components/compendium/Markdown';
import {
  BottomSheet,
  Button,
  Card,
  EmptyState,
  IconButton,
  SkeletonCard,
  Stepper,
  Text,
  TextField,
} from '@/components/ui';
import {
  isIsoDate,
  today,
  useDeleteSession,
  useSaveSession,
  useSessionLogs,
  type SessionDraft,
  type SessionLog,
} from '@/features/diary/api';
import { toAppError } from '@/lib/errors';
import { confirm, toast } from '@/stores/feedback';
import { useTheme } from '@/theme/ThemeProvider';

function SessionEditor({
  campaignId,
  draft,
  onClose,
}: {
  campaignId: string;
  draft: SessionDraft;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const save = useSaveSession(campaignId);
  const remove = useDeleteSession(campaignId);
  const [value, setValue] = useState(draft);
  const set = (patch: Partial<SessionDraft>) => setValue((v) => ({ ...v, ...patch }));
  const dateOk = isIsoDate(value.played_on);

  const submit = () =>
    save.mutate(
      { ...value, title: value.title.trim(), body: value.body.trim() },
      {
        onSuccess: () => {
          toast(t('diary.saved'), { tone: 'success' });
          onClose();
        },
        onError: (e) => toast(t(toAppError(e).key), { tone: 'danger' }),
      },
    );

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={value.id ? t('diary.edit') : t('diary.new')}
      footer={
        <View style={{ gap: spacing.sm }}>
          <Button
            label={t('common.save')}
            icon="content-save-outline"
            onPress={submit}
            loading={save.isPending}
            disabled={!dateOk || (!value.title.trim() && !value.body.trim())}
            fullWidth
          />
          {value.id ? (
            <Button
              variant="ghost"
              icon="delete-outline"
              label={t('common.remove')}
              onPress={async () => {
                const ok = await confirm({
                  title: t('diary.deleteTitle', { n: value.session_no }),
                  destructive: true,
                  confirmLabel: t('common.remove'),
                  icon: 'delete-outline',
                });
                if (ok && value.id) remove.mutate(value.id, { onSuccess: onClose });
              }}
              fullWidth
            />
          ) : null}
        </View>
      }>
      <View style={{ gap: spacing.md }}>
        <Stepper
          label={t('diary.number')}
          value={value.session_no}
          onChange={(session_no) => set({ session_no })}
          min={1}
          max={9999}
        />
        <TextField
          label={t('diary.date')}
          icon="calendar-outline"
          value={value.played_on}
          onChangeText={(played_on) => set({ played_on })}
          placeholder="2026-12-01"
          error={dateOk ? null : t('diary.dateError')}
          autoCapitalize="none"
        />
        <TextField
          label={t('diary.titleLabel')}
          value={value.title}
          onChangeText={(title) => set({ title })}
          placeholder={t('diary.titlePlaceholder')}
          maxLength={120}
        />
        <TextField
          label={t('diary.body')}
          value={value.body}
          onChangeText={(body) => set({ body })}
          placeholder={t('diary.bodyPlaceholder')}
          hint={t('diary.bodyHint')}
          multiline
          maxLength={20000}
        />
      </View>
    </BottomSheet>
  );
}

function SessionCard({ log, onEdit }: { log: SessionLog; onEdit?: () => void }) {
  const { t, i18n } = useTranslation();
  const { spacing } = useTheme();
  const date = new Intl.DateTimeFormat(i18n.language, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${log.played_on}T12:00:00`));
  return (
    <Card padding={spacing.md}>
      <View style={{ gap: spacing.sm }}>
        <View style={styles.row}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text variant="overline" color="accentStrong" uppercase>
              {t('diary.session', { n: log.session_no })} · {date}
            </Text>
            {log.title ? <Text variant="subheading">{log.title}</Text> : null}
          </View>
          {onEdit ? <IconButton icon="pencil-outline" label={t('diary.edit')} onPress={onEdit} /> : null}
        </View>
        <Markdown text={log.body} />
      </View>
    </Card>
  );
}

/** Session recaps: the GM writes them, everyone at the table reads them. */
export function SessionDiary({ campaignId, isGm }: { campaignId: string; isGm: boolean }) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const logs = useSessionLogs(campaignId);
  const [editing, setEditing] = useState<SessionDraft | null>(null);
  const list = logs.data ?? [];
  const next = (list[0]?.session_no ?? 0) + 1;

  return (
    <View style={{ gap: spacing.md }}>
      {isGm ? (
        <Button
          icon="plus"
          label={t('diary.new')}
          onPress={() => setEditing({ session_no: next, played_on: today(), title: '', body: '' })}
        />
      ) : null}
      {logs.isPending ? (
        <SkeletonCard lines={4} />
      ) : list.length === 0 ? (
        <EmptyState
          icon="book-open-variant"
          title={t('diary.empty')}
          message={isGm ? t('diary.emptyGm') : t('diary.emptyPlayer')}
        />
      ) : (
        list.map((log) => (
          <SessionCard
            key={log.id}
            log={log}
            onEdit={
              isGm
                ? () =>
                    setEditing({
                      id: log.id,
                      session_no: log.session_no,
                      played_on: log.played_on,
                      title: log.title,
                      body: log.body,
                    })
                : undefined
            }
          />
        ))
      )}
      {editing ? (
        <SessionEditor campaignId={campaignId} draft={editing} onClose={() => setEditing(null)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 8 },
});
