import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { LootSheet } from '@/components/campaign/LootSheet';
import { EntryView } from '@/components/compendium/EntryView';
import {
  BottomSheet,
  Button,
  Card,
  EmptyState,
  Icon,
  IconButton,
  Screen,
  Segmented,
  Text,
} from '@/components/ui';
import { useMyCampaigns } from '@/features/campaigns/api';
import { useMyCharacters } from '@/features/characters/api';
import { ADDABLE_TO_SHEET, useAddToCharacter } from '@/features/compendium/addTo';
import { useCompendiumEntry } from '@/features/compendium/api';
import { translationError, useEntryTranslation } from '@/features/compendium/translation';
import {
  isCompendiumKind,
  type CompendiumKind,
  type CreatureEntry,
  type ItemRow,
} from '@/features/compendium/types';
import { useAddToNotebook } from '@/features/notebook/api';
import { useRuleNames } from '@/i18n/names';
import { useFavorites, useIsFavorite } from '@/stores/favorites';
import { toast } from '@/stores/feedback';
import { useTheme } from '@/theme/ThemeProvider';

/** Notebook tab each kind lands in when the GM saves it. */
const NOTEBOOK_TAB: Partial<Record<CompendiumKind, string>> = {
  creatures: 'enemies',
  items: 'items',
  deities: 'npcs',
};

export default function CompendiumEntryScreen() {
  const params = useLocalSearchParams<{ kind: string; id: string }>();
  const kind: CompendiumKind = isCompendiumKind(params.kind) ? params.kind : 'creatures';
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const { spacing } = useTheme();
  const names = useRuleNames();
  const entry = useCompendiumEntry(kind, params.id);
  const characters = useMyCharacters();
  const campaigns = useMyCampaigns();
  const addToCharacter = useAddToCharacter();
  const addToNotebook = useAddToNotebook();
  const [picking, setPicking] = useState<'character' | 'notebook' | null>(null);
  const [requested, setRequested] = useState(false);
  const [original, setOriginal] = useState(false);
  const translation = useEntryTranslation(kind, params.id, requested);
  const favorite = useIsFavorite(kind, params.id ?? '');
  const toggleFavorite = useFavorites((s) => s.toggle);
  const spanish = (i18n.language ?? '').startsWith('es');

  const gmCampaigns = (campaigns.data ?? []).filter((c) => c.role === 'gm');
  const canAddToSheet = ADDABLE_TO_SHEET.includes(kind) && (characters.data?.length ?? 0) > 0;
  const canAddToNotebook = !!NOTEBOOK_TAB[kind] && gmCampaigns.length > 0;
  const canGiveLoot = kind === 'items' && gmCampaigns.length > 0;
  const [looting, setLooting] = useState(false);
  const openLink = (k: CompendiumKind, id: string) =>
    router.push({ pathname: '/compendium/[kind]/[id]', params: { kind: k, id } });

  if (entry.isPending) {
    return (
      <Screen>
        <ActivityIndicator accessibilityLabel={t('common.loading')} />
      </Screen>
    );
  }
  if (entry.isError || !entry.data) {
    return (
      <Screen>
        <EmptyState
          tone="danger"
          icon={entry.isError ? 'cloud-alert' : 'book-remove-outline'}
          title={entry.isError ? t('compendium.loadFailed') : t('compendium.notFound')}
          action={{ label: t('common.back'), icon: 'arrow-left', onPress: () => router.back() }}
        />
      </Screen>
    );
  }
  const source = entry.data;
  const tr = translation.data;
  const translated = !!tr && !original;
  const data =
    translated && tr
      ? {
          ...source,
          md: tr.md ?? source.md,
          ...(kind === 'creatures'
            ? {
                act: (source as CreatureEntry).act?.map((a, i) => ({
                  ...a,
                  md: tr.act?.[String(i)] ?? a.md,
                })),
              }
            : {}),
        }
      : source;

  return (
    <Screen>
      <Stack.Screen
        options={{
          title: data.n,
          headerRight: () => (
            <IconButton
              icon={favorite ? 'star' : 'star-outline'}
              color={favorite ? 'accentStrong' : undefined}
              label={favorite ? t('compendium.unfavorite') : t('compendium.favorite')}
              onPress={() => toggleFavorite({ kind, id: data.id, name: data.n })}
            />
          ),
        }}
      />
      {spanish && (source.md || (kind === 'creatures' && (source as CreatureEntry).act?.length)) ? (
        tr ? (
          <View style={{ gap: 4 }}>
            <Segmented
              label={t('compendium.translation.label')}
              value={original ? 'en' : 'es'}
              onChange={(v) => setOriginal(v === 'en')}
              options={[
                { value: 'es', label: t('compendium.translation.spanish'), icon: 'translate' },
                { value: 'en', label: t('compendium.translation.original') },
              ]}
            />
            {translated ? (
              <Text variant="caption" color="textSubtle">
                {t('compendium.translation.machine')}
              </Text>
            ) : null}
          </View>
        ) : translation.isFetching ? (
          <View style={[styles.row, { gap: spacing.sm }]}>
            <ActivityIndicator />
            <Text variant="caption" color="textMuted">
              {t('compendium.translation.working')}
            </Text>
          </View>
        ) : translation.isError ? (
          <Text variant="caption" color="textSubtle">
            {t(`compendium.translation.errors.${translationError(translation.error)}`)}
          </Text>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            icon="translate"
            label={t('compendium.translation.translate')}
            onPress={() => setRequested(true)}
          />
        )
      ) : null}
      {canAddToSheet || canAddToNotebook || canGiveLoot ? (
        <View style={[styles.row, { gap: spacing.sm }]}>
          {canAddToSheet ? (
            <Button
              icon="account-plus-outline"
              label={t('compendium.addToCharacter')}
              onPress={() => setPicking('character')}
              style={styles.grow}
              testID="add-to-character"
            />
          ) : null}
          {canGiveLoot ? (
            <Button
              variant="secondary"
              icon="treasure-chest"
              label={t('loot.giveAsLoot')}
              onPress={() => setLooting(true)}
              style={styles.grow}
            />
          ) : null}
          {canAddToNotebook ? (
            <Button
              variant="secondary"
              icon="notebook-plus-outline"
              label={t('compendium.addToNotebook')}
              onPress={() => setPicking('notebook')}
              style={styles.grow}
            />
          ) : null}
        </View>
      ) : null}

      <EntryView kind={kind} entry={data} onLink={openLink} />

      {canGiveLoot ? (
        <LootSheet
          visible={looting}
          onClose={() => setLooting(false)}
          campaigns={gmCampaigns.map((c) => ({ id: c.id, name: c.name }))}
          item={data as ItemRow}
        />
      ) : null}

      <BottomSheet
        visible={picking !== null}
        onClose={() => setPicking(null)}
        title={picking === 'notebook' ? t('compendium.pickCampaign') : t('compendium.pickCharacter')}
        subtitle={data.n}>
        <View style={{ gap: spacing.sm }}>
          {picking === 'character'
            ? (characters.data ?? []).map((c) => (
                <Card
                  key={c.id}
                  padding={spacing.md}
                  onPress={() =>
                    addToCharacter.mutate(
                      { kind, row: data, character: c },
                      {
                        onSuccess: () => {
                          setPicking(null);
                          toast(t('compendium.added', { name: data.n, to: c.name }), {
                            tone: 'success',
                            icon: 'check',
                          });
                        },
                        onError: () => toast(t('errors.saveFailed'), { tone: 'danger' }),
                      },
                    )
                  }>
                  <View style={[styles.row, { gap: spacing.sm }]}>
                    <Icon name="account-circle-outline" color="accentStrong" />
                    <View style={styles.grow}>
                      <Text variant="bodyStrong">{c.name}</Text>
                      <Text variant="caption" color="textMuted">
                        {[
                          names.ancestry(c.ancestry_id),
                          t(`rules.classes.${c.class_id}.name`),
                          t('common.levelShort', { level: c.level }),
                        ].join(' · ')}
                      </Text>
                    </View>
                  </View>
                </Card>
              ))
            : gmCampaigns.map((c) => (
                <Card
                  key={c.id}
                  padding={spacing.md}
                  onPress={() =>
                    addToNotebook.mutate(
                      {
                        campaignId: c.id,
                        tab: NOTEBOOK_TAB[kind] ?? 'plots',
                        ref: { kind, id: data.id, name: data.n },
                      },
                      {
                        onSuccess: () => {
                          setPicking(null);
                          toast(t('compendium.added', { name: data.n, to: c.name }), {
                            tone: 'success',
                            icon: 'notebook-check-outline',
                          });
                        },
                        onError: () => toast(t('errors.saveFailed'), { tone: 'danger' }),
                      },
                    )
                  }>
                  <View style={[styles.row, { gap: spacing.sm }]}>
                    <Icon name="castle" color="accentStrong" />
                    <Text variant="bodyStrong" style={styles.grow}>
                      {c.name}
                    </Text>
                  </View>
                </Card>
              ))}
        </View>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  grow: { flex: 1 },
});
