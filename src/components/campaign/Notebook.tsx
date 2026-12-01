import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { CompendiumRow } from '@/components/compendium/CompendiumRow';
import {
  BottomSheet,
  Button,
  Card,
  Chip,
  EmptyState,
  Icon,
  IconButton,
  Text,
  TextField,
  Toggle,
} from '@/components/ui';
import { searchRows, useCompendiumIndex } from '@/features/compendium/api';
import type { AnyRow, CompendiumKind } from '@/features/compendium/types';
import {
  DEFAULT_TABS,
  refOf,
  useDeleteEntry,
  useNotebookEntries,
  useNotebookTabs,
  useSaveEntry,
  useSaveNotebookTabs,
  type CompendiumRef,
  type EntryDraft,
  type NotebookEntry,
} from '@/features/notebook/api';
import { confirm, toast } from '@/stores/feedback';
import { useTheme } from '@/theme/ThemeProvider';

import { GmNotes } from './GmNotes';

const LOOSE = '__loose';
const LINKABLE: CompendiumKind[] = ['creatures', 'items', 'spells', 'deities', 'feats'];

/**
 * The GM's notebook: entries in tabs (NPCs, plots, quests, enemies…), each
 * optionally linked to a compendium entry and optionally shared with the
 * players. Players see a read-only view of the shared entries.
 */
export function Notebook({ campaignId, isGm }: { campaignId: string; isGm: boolean }) {
  const { t } = useTranslation();
  const router = useRouter();
  const { spacing } = useTheme();
  const entries = useNotebookEntries(campaignId);
  const customTabs = useNotebookTabs(campaignId, isGm);
  const saveTabs = useSaveNotebookTabs(campaignId);
  const [tab, setTab] = useState<string>(isGm ? 'npcs' : '');
  const [filter, setFilter] = useState('');
  const [editing, setEditing] = useState<{ id: string | null; draft: EntryDraft } | null>(null);
  const [reading, setReading] = useState<NotebookEntry | null>(null);
  const [newTab, setNewTab] = useState<string | null>(null);

  const list = useMemo(() => entries.data ?? [], [entries.data]);
  const tabs = useMemo(() => {
    const fromEntries = [...new Set(list.map((e) => e.tab))];
    if (!isGm) return fromEntries;
    const all: string[] = [...DEFAULT_TABS, ...(customTabs.data ?? [])];
    for (const name of fromEntries) if (!all.includes(name)) all.push(name);
    return all;
  }, [list, customTabs.data, isGm]);
  const activeTab = tab === LOOSE || tabs.includes(tab) ? tab : (tabs[0] ?? '');
  const label = (name: string) =>
    (DEFAULT_TABS as readonly string[]).includes(name) ? t(`notebook.defaultTabs.${name}`) : name;

  const visible = list.filter((e) => {
    if (filter.trim()) {
      const q = filter.trim().toLowerCase();
      return e.title.toLowerCase().includes(q) || e.body.toLowerCase().includes(q);
    }
    return e.tab === activeTab;
  });

  const openRef = (ref: CompendiumRef) =>
    router.push({ pathname: '/compendium/[kind]/[id]', params: { kind: ref.kind, id: ref.id } });

  if (entries.isPending) return <ActivityIndicator accessibilityLabel={t('common.loading')} />;

  if (!isGm && list.length === 0) {
    return (
      <EmptyState
        icon="notebook-outline"
        title={t('notebook.nothingShared')}
        message={t('notebook.nothingSharedHint')}
      />
    );
  }

  return (
    <View style={{ gap: spacing.md }}>
      <View style={styles.chips} accessibilityRole="tablist">
        {isGm ? (
          <Chip
            icon="note-text-outline"
            label={t('notebook.loose')}
            selected={activeTab === LOOSE && !filter}
            onPress={() => {
              setTab(LOOSE);
              setFilter('');
            }}
          />
        ) : null}
        {tabs.map((name) => {
          const count = list.filter((e) => e.tab === name).length;
          return (
            <Chip
              key={name}
              label={count ? `${label(name)} · ${count}` : label(name)}
              selected={activeTab === name && !filter}
              onPress={() => {
                setTab(name);
                setFilter('');
              }}
            />
          );
        })}
        {isGm ? <Chip icon="plus" label={t('notebook.newTab')} onPress={() => setNewTab('')} /> : null}
      </View>

      {activeTab === LOOSE && !filter ? (
        <GmNotes campaignId={campaignId} />
      ) : (
        <>
          <TextField
            label={t('notebook.search')}
            icon="magnify"
            value={filter}
            onChangeText={setFilter}
            placeholder={t('notebook.searchPlaceholder')}
          />
          {isGm && !filter ? (
            <Button
              icon="plus"
              label={t('notebook.newEntry', { tab: label(activeTab) })}
              onPress={() =>
                setEditing({
                  id: null,
                  draft: { tab: activeTab, title: '', body: '', shared: false, pinned: false, ref: null },
                })
              }
              testID="new-entry"
            />
          ) : null}
          {visible.length === 0 ? (
            <View style={{ gap: spacing.sm }}>
              <Text color="textMuted">{filter ? t('catalog.empty') : t('notebook.emptyTab')}</Text>
              {isGm && !filter && !(DEFAULT_TABS as readonly string[]).includes(activeTab) ? (
                <Button
                  variant="ghost"
                  icon="tab-remove"
                  label={t('notebook.removeTab')}
                  onPress={() => saveTabs.mutate((customTabs.data ?? []).filter((x) => x !== activeTab))}
                />
              ) : null}
            </View>
          ) : (
            visible.map((entry) => {
              const ref = refOf(entry);
              return (
                <Card
                  key={entry.id}
                  padding={spacing.md}
                  onPress={() =>
                    isGm
                      ? setEditing({
                          id: entry.id,
                          draft: {
                            tab: entry.tab,
                            title: entry.title,
                            body: entry.body,
                            shared: entry.shared,
                            pinned: entry.pinned,
                            ref,
                          },
                        })
                      : setReading(entry)
                  }
                  accessibilityLabel={entry.title}>
                  <View style={{ gap: 4 }}>
                    <View style={[styles.row, { gap: spacing.xs }]}>
                      {entry.pinned ? <Icon name="pin" size={16} color="accentStrong" /> : null}
                      <Text variant="bodyStrong" style={styles.flex}>
                        {entry.title}
                      </Text>
                      {isGm && entry.shared ? (
                        <Chip size="sm" tone="success" icon="eye-outline" label={t('notebook.shared')} />
                      ) : null}
                    </View>
                    {filter ? (
                      <Text variant="caption" color="accentStrong">
                        {label(entry.tab)}
                      </Text>
                    ) : null}
                    {entry.body ? (
                      <Text color="textMuted" numberOfLines={3}>
                        {entry.body}
                      </Text>
                    ) : null}
                    {ref ? (
                      <View style={styles.chips}>
                        <Chip
                          size="sm"
                          tone="accent"
                          icon="book-open-page-variant-outline"
                          label={ref.name ?? ref.id}
                          onPress={() => openRef(ref)}
                        />
                      </View>
                    ) : null}
                  </View>
                </Card>
              );
            })
          )}
        </>
      )}

      {isGm ? (
        <Text variant="caption" color="textSubtle">
          {t('notebook.privacy')}
        </Text>
      ) : null}

      <EntryEditor
        campaignId={campaignId}
        editing={editing}
        tabs={tabs}
        tabLabel={label}
        onClose={() => setEditing(null)}
        onOpenRef={openRef}
      />

      <BottomSheet visible={!!reading} onClose={() => setReading(null)} title={reading?.title ?? ''}>
        {reading ? (
          <View style={{ gap: spacing.md }}>
            <Text>{reading.body}</Text>
            {refOf(reading) ? (
              <Button
                icon="book-open-page-variant-outline"
                label={t('notebook.openInCompendium', { name: refOf(reading)?.name ?? '' })}
                onPress={() => {
                  const ref = refOf(reading);
                  setReading(null);
                  if (ref) openRef(ref);
                }}
              />
            ) : null}
          </View>
        ) : null}
      </BottomSheet>

      <BottomSheet
        visible={newTab !== null}
        onClose={() => setNewTab(null)}
        title={t('notebook.newTab')}
        footer={
          <Button
            style={styles.flex}
            icon="check"
            label={t('common.save')}
            disabled={!newTab?.trim() || tabs.includes(newTab.trim())}
            onPress={() => {
              const name = (newTab ?? '').trim().slice(0, 30);
              saveTabs.mutate([...(customTabs.data ?? []), name], {
                onSuccess: () => {
                  setTab(name);
                  setNewTab(null);
                },
                onError: () => toast(t('errors.saveFailed'), { tone: 'danger' }),
              });
            }}
          />
        }>
        <TextField
          label={t('notebook.tabName')}
          value={newTab ?? ''}
          onChangeText={setNewTab}
          maxLength={30}
          placeholder={t('notebook.tabNamePlaceholder')}
          autoFocus
        />
      </BottomSheet>
    </View>
  );
}

function EntryEditor({
  campaignId,
  editing,
  tabs,
  tabLabel,
  onClose,
  onOpenRef,
}: {
  campaignId: string;
  editing: { id: string | null; draft: EntryDraft } | null;
  tabs: string[];
  tabLabel: (name: string) => string;
  onClose: () => void;
  onOpenRef: (ref: CompendiumRef) => void;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const save = useSaveEntry(campaignId);
  const remove = useDeleteEntry(campaignId);
  const [draft, setDraft] = useState<EntryDraft | null>(null);
  const [lastKey, setLastKey] = useState<string | null>(null);
  const [linking, setLinking] = useState(false);
  const key = editing ? (editing.id ?? `new-${editing.draft.tab}`) : null;
  if (key !== lastKey) {
    setLastKey(key);
    setDraft(editing?.draft ?? null);
    setLinking(false);
  }
  if (!editing || !draft) return null;
  const set = (patch: Partial<EntryDraft>) => setDraft({ ...draft, ...patch });

  const submit = () =>
    save.mutate(
      {
        id: editing.id,
        draft: { ...draft, title: draft.title.trim() || draft.ref?.name || t('notebook.untitled') },
      },
      {
        onSuccess: onClose,
        onError: () => toast(t('errors.saveFailed'), { tone: 'danger' }),
      },
    );

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={editing.id ? t('notebook.editEntry') : t('notebook.newEntryTitle')}
      subtitle={tabLabel(draft.tab)}
      maxHeightRatio={0.92}
      footer={
        <View style={[styles.row, { gap: spacing.sm, flex: 1 }]}>
          {editing.id ? (
            <IconButton
              icon="delete-outline"
              label={t('common.remove')}
              color="danger"
              onPress={async () => {
                const ok = await confirm({
                  title: t('notebook.deleteTitle', { title: draft.title }),
                  destructive: true,
                  confirmLabel: t('common.remove'),
                  icon: 'delete-outline',
                });
                if (ok && editing.id) remove.mutate(editing.id, { onSuccess: onClose });
              }}
            />
          ) : null}
          <Button
            style={styles.flex}
            icon="check"
            label={t('common.save')}
            loading={save.isPending}
            onPress={submit}
          />
        </View>
      }>
      <View style={{ gap: spacing.md }}>
        <TextField
          label={t('notebook.title')}
          value={draft.title}
          onChangeText={(title) => set({ title })}
          maxLength={120}
          placeholder={draft.ref?.name}
        />
        <TextField
          label={t('notebook.body')}
          value={draft.body}
          onChangeText={(body) => set({ body })}
          multiline
          maxLength={20000}
          placeholder={t('notebook.bodyPlaceholder')}
        />
        <View style={{ gap: 4 }}>
          <Text variant="label" color="textMuted">
            {t('notebook.tab')}
          </Text>
          <View style={styles.chips}>
            {tabs.map((name) => (
              <Chip
                key={name}
                size="sm"
                label={tabLabel(name)}
                selected={draft.tab === name}
                onPress={() => set({ tab: name })}
              />
            ))}
          </View>
        </View>
        <Toggle
          icon="eye-outline"
          label={t('notebook.shareToggle')}
          description={t('notebook.shareHint')}
          value={draft.shared}
          onChange={(shared) => set({ shared })}
        />
        <Toggle
          icon="pin-outline"
          label={t('notebook.pin')}
          value={draft.pinned}
          onChange={(pinned) => set({ pinned })}
        />

        {draft.ref ? (
          <Card tone="sunken" padding={spacing.md}>
            <View style={[styles.row, { gap: spacing.sm }]}>
              <Icon name="book-open-page-variant-outline" color="accentStrong" />
              <Text variant="bodyStrong" style={styles.flex}>
                {draft.ref.name ?? draft.ref.id}
              </Text>
              <IconButton
                icon="open-in-new"
                label={t('notebook.openInCompendium', { name: draft.ref.name ?? '' })}
                onPress={() => draft.ref && onOpenRef(draft.ref)}
              />
              <IconButton icon="link-off" label={t('notebook.unlink')} onPress={() => set({ ref: null })} />
            </View>
          </Card>
        ) : linking ? (
          <CompendiumLinker onPick={(ref) => set({ ref, title: draft.title || ref.name || '' })} />
        ) : (
          <Button
            variant="secondary"
            icon="link-variant"
            label={t('notebook.link')}
            onPress={() => setLinking(true)}
          />
        )}
      </View>
    </BottomSheet>
  );
}

/** Small compendium search to link a notebook entry to a creature, item… */
function CompendiumLinker({ onPick }: { onPick: (ref: CompendiumRef) => void }) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [kind, setKind] = useState<CompendiumKind>('creatures');
  const [query, setQuery] = useState('');
  const index = useCompendiumIndex(kind);
  const hits = query.trim().length >= 2 ? searchRows((index.data ?? []) as readonly AnyRow[], query, 15) : [];
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={styles.chips}>
        {LINKABLE.map((k) => (
          <Chip
            key={k}
            size="sm"
            label={t(`compendium.kinds.${k}`)}
            selected={kind === k}
            onPress={() => setKind(k)}
          />
        ))}
      </View>
      <TextField
        label={t('notebook.linkSearch')}
        icon="magnify"
        value={query}
        onChangeText={setQuery}
        placeholder={t(`compendium.placeholders.${kind}`)}
        autoCorrect={false}
        autoCapitalize="none"
      />
      {index.isPending ? <ActivityIndicator /> : null}
      {hits.map((row) => (
        <CompendiumRow
          key={row.id}
          kind={kind}
          row={row}
          onPress={() => onPick({ kind, id: row.id, name: row.n })}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
});
