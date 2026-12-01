import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  BottomSheet,
  Button,
  Card,
  Chip,
  EmptyState,
  Section,
  Stepper,
  Text,
  TextField,
} from '@/components/ui';
import { FeatPicker } from '@/components/character/catalog/FeatPicker';
import { RulesText } from '@/components/compendium/RulesText';
import { toJson, type useUpdateCharacter } from '@/features/characters/api';
import type { SheetModel } from '@/features/characters/useSheet';
import { newEntryId } from '@/rules/character';
import { heritageById } from '@/rules/data/ancestries';
import type { CatalogFeat } from '@/rules/data/catalog';
import { ACTION_COSTS, FEAT_TYPES, type Action, type Feat } from '@/rules/schemas';
import { confirm } from '@/stores/feedback';
import { useTheme } from '@/theme/ThemeProvider';

interface FeatsTabProps {
  model: SheetModel;
  canEdit: boolean;
  update: ReturnType<typeof useUpdateCharacter>;
}

export function FeatsTab({ model, canEdit, update }: FeatsTabProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { character, sheet } = model;
  const [feat, setFeat] = useState<Feat | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const [picking, setPicking] = useState(false);
  const heritage = heritageById(character.heritageId);
  const addFromCatalog = (f: CatalogFeat) => {
    update.mutate({
      feats: toJson([
        ...character.feats,
        {
          id: newEntryId('feat'),
          ref: f.id,
          name: f.name.slice(0, 60),
          type: f.type,
          level: Math.min(character.level, Math.max(1, f.level)),
          notes: '',
        },
      ]),
    });
    setPicking(false);
  };
  const features = sheet.classData?.features.filter(([lvl]) => lvl <= character.level) ?? [];

  const saveFeat = (f: Feat) => {
    const exists = character.feats.some((x) => x.id === f.id);
    update.mutate({
      feats: toJson(exists ? character.feats.map((x) => (x.id === f.id ? f : x)) : [...character.feats, f]),
    });
    setFeat(null);
  };
  const saveAction = (a: Action) => {
    const exists = character.actions.some((x) => x.id === a.id);
    update.mutate({
      actions: toJson(
        exists ? character.actions.map((x) => (x.id === a.id ? a : x)) : [...character.actions, a],
      ),
    });
    setAction(null);
  };
  const remove = async (name: string, run: () => void) => {
    const ok = await confirm({
      title: t('common.removeItem', { name }),
      destructive: true,
      confirmLabel: t('common.remove'),
      icon: 'delete-outline',
    });
    if (ok) run();
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <Section
        title={t('sheet.actions')}
        action={
          canEdit ? (
            <Button
              size="sm"
              variant="ghost"
              icon="plus"
              label={t('common.add')}
              onPress={() => setAction({ id: newEntryId('act'), name: '', cost: '1', traits: [], notes: '' })}
            />
          ) : null
        }>
        {character.actions.length === 0 ? (
          <Text variant="caption" color="textSubtle">
            {t('sheet.noActions')}
          </Text>
        ) : (
          <View style={{ gap: spacing.sm }}>
            {character.actions.map((a) => (
              <Card
                key={a.id}
                padding={spacing.md}
                onPress={canEdit ? () => setAction(a) : undefined}
                accessibilityLabel={`${a.name}, ${t(`sheet.actionCost.${a.cost}`)}`}>
                <View style={styles.row}>
                  <ActionGlyph cost={a.cost} />
                  <View style={styles.flex}>
                    <Text variant="bodyStrong">{a.name}</Text>
                    {a.notes ? (
                      <Text variant="caption" color="textMuted" numberOfLines={3}>
                        {a.notes}
                      </Text>
                    ) : null}
                  </View>
                </View>
              </Card>
            ))}
          </View>
        )}
      </Section>

      <Section
        title={t('sheet.feats')}
        action={
          canEdit ? (
            <View style={styles.row}>
              <Button
                size="sm"
                variant="ghost"
                icon="format-list-bulleted"
                label={t('catalog.fromCatalog')}
                onPress={() => setPicking(true)}
              />
              <Button
                size="sm"
                variant="ghost"
                icon="plus"
                label={t('common.add')}
                onPress={() =>
                  setFeat({
                    id: newEntryId('feat'),
                    name: '',
                    type: 'class',
                    level: character.level,
                    notes: '',
                  })
                }
              />
            </View>
          ) : null
        }>
        {character.feats.length === 0 ? (
          <EmptyState
            icon="star-four-points-outline"
            title={t('sheet.noFeats')}
            message={t('sheet.noFeatsHint')}
          />
        ) : (
          <View style={{ gap: spacing.sm }}>
            {[...character.feats]
              .sort((x, y) => x.level - y.level)
              .map((f) => (
                <Card
                  key={f.id}
                  padding={spacing.md}
                  onPress={canEdit ? () => setFeat(f) : undefined}
                  accessibilityLabel={f.name}>
                  <View style={styles.row}>
                    <View style={styles.flex}>
                      <Text variant="bodyStrong">{f.name}</Text>
                      {f.notes ? (
                        <Text variant="caption" color="textMuted" numberOfLines={3}>
                          {f.notes}
                        </Text>
                      ) : null}
                    </View>
                    <Chip size="sm" tone="accent" label={t(`sheet.featTypes.${f.type}`)} />
                    <Chip size="sm" label={t('common.levelShort', { level: f.level })} />
                  </View>
                </Card>
              ))}
          </View>
        )}
      </Section>

      {features.length ? (
        <Section title={t('sheet.classFeatures')}>
          <View style={styles.chips}>
            {features.map(([lvl, id]) => (
              <Chip key={`${lvl}-${id}`} label={`${t(`rules.features.${id}`)} · ${lvl}`} />
            ))}
          </View>
        </Section>
      ) : null}

      <BottomSheet
        visible={picking}
        onClose={() => setPicking(false)}
        title={t('catalog.catalogTitle')}
        subtitle={t('sheet.feats')}
        maxHeightRatio={0.92}>
        {picking ? (
          <FeatPicker
            types={['class', 'ancestry', 'skill', 'general']}
            ancestryOwners={[character.ancestryId, ...(heritage && !heritage.ancestry ? [heritage.id] : [])]}
            classId={character.classId}
            maxLevel={character.level}
            taken={new Set(character.feats.flatMap((f) => (f.ref ? [f.ref] : [])))}
            onPick={addFromCatalog}
            allowAny
          />
        ) : null}
      </BottomSheet>
      <FeatEditor
        feat={feat}
        isNew={!!feat && !character.feats.some((x) => x.id === feat.id)}
        onClose={() => setFeat(null)}
        onSave={saveFeat}
        onRemove={(f) =>
          void remove(f.name, () => {
            update.mutate({ feats: toJson(character.feats.filter((x) => x.id !== f.id)) });
            setFeat(null);
          })
        }
      />
      <ActionEditor
        action={action}
        isNew={!!action && !character.actions.some((x) => x.id === action.id)}
        onClose={() => setAction(null)}
        onSave={saveAction}
        onRemove={(a) =>
          void remove(a.name, () => {
            update.mutate({ actions: toJson(character.actions.filter((x) => x.id !== a.id)) });
            setAction(null);
          })
        }
      />
    </View>
  );
}

export function ActionGlyph({ cost }: { cost: Action['cost'] }) {
  const { colors } = useTheme();
  const { t } = useTranslation();
  const n = cost === '1' ? 1 : cost === '2' ? 2 : cost === '3' ? 3 : 0;
  return (
    <View style={styles.glyph} accessibilityLabel={t(`sheet.actionCost.${cost}`)}>
      {n > 0 ? (
        Array.from({ length: n }, (_, i) => (
          <View key={i} style={[styles.diamond, { backgroundColor: colors.accent }]} />
        ))
      ) : (
        <Text variant="caption" color="accentStrong">
          {cost === 'reaction' ? '↺' : cost === 'free' ? '◇' : '•'}
        </Text>
      )}
    </View>
  );
}

function useEditorDraft<T extends { id: string }>(value: T | null): [T | null, (patch: Partial<T>) => void] {
  const [draft, setDraft] = useState<T | null>(value);
  const [lastId, setLastId] = useState<string | null>(null);
  if ((value?.id ?? null) !== lastId) {
    setLastId(value?.id ?? null);
    setDraft(value);
  }
  return [draft, (patch) => setDraft((d) => (d ? { ...d, ...patch } : d))];
}

function FeatEditor({
  feat,
  isNew,
  onClose,
  onSave,
  onRemove,
}: {
  feat: Feat | null;
  isNew: boolean;
  onClose: () => void;
  onSave: (f: Feat) => void;
  onRemove: (f: Feat) => void;
}) {
  const { t } = useTranslation();
  const [draft, set] = useEditorDraft(feat);
  if (!feat || !draft) return null;
  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={isNew ? t('sheet.addFeat') : draft.name}
      footer={
        <>
          {!isNew ? (
            <Button
              variant="danger"
              icon="delete-outline"
              label={t('common.remove')}
              onPress={() => onRemove(feat)}
            />
          ) : null}
          <Button
            style={styles.flex}
            icon="check"
            label={t('common.save')}
            disabled={!draft.name.trim()}
            onPress={() => onSave({ ...draft, name: draft.name.trim() })}
          />
        </>
      }>
      <TextField
        label={t('common.name')}
        value={draft.name}
        onChangeText={(name) => set({ name })}
        maxLength={60}
        autoFocus={isNew}
      />
      <View style={styles.chips}>
        {FEAT_TYPES.map((type) => (
          <Chip
            key={type}
            label={t(`sheet.featTypes.${type}`)}
            selected={draft.type === type}
            onPress={() => set({ type })}
          />
        ))}
      </View>
      <Stepper
        label={t('common.level')}
        value={draft.level}
        onChange={(level) => set({ level })}
        min={1}
        max={20}
      />
      <TextField
        label={t('sheet.notes')}
        value={draft.notes}
        onChangeText={(notes) => set({ notes })}
        multiline
        maxLength={1000}
      />
      {draft.ref ? <RulesText kind="feats" id={draft.ref} /> : null}
    </BottomSheet>
  );
}

function ActionEditor({
  action,
  isNew,
  onClose,
  onSave,
  onRemove,
}: {
  action: Action | null;
  isNew: boolean;
  onClose: () => void;
  onSave: (a: Action) => void;
  onRemove: (a: Action) => void;
}) {
  const { t } = useTranslation();
  const [draft, set] = useEditorDraft(action);
  if (!action || !draft) return null;
  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={isNew ? t('sheet.addAction') : draft.name}
      footer={
        <>
          {!isNew ? (
            <Button
              variant="danger"
              icon="delete-outline"
              label={t('common.remove')}
              onPress={() => onRemove(action)}
            />
          ) : null}
          <Button
            style={styles.flex}
            icon="check"
            label={t('common.save')}
            disabled={!draft.name.trim()}
            onPress={() => onSave({ ...draft, name: draft.name.trim() })}
          />
        </>
      }>
      <TextField
        label={t('common.name')}
        value={draft.name}
        onChangeText={(name) => set({ name })}
        maxLength={60}
        autoFocus={isNew}
      />
      <View style={styles.chips}>
        {ACTION_COSTS.map((cost) => (
          <Chip
            key={cost}
            label={t(`sheet.actionCost.${cost}`)}
            selected={draft.cost === cost}
            onPress={() => set({ cost })}
          />
        ))}
      </View>
      <TextField
        label={t('sheet.traits')}
        value={draft.traits.join(', ')}
        onChangeText={(v) =>
          set({
            traits: v
              .split(',')
              .map((x) => x.trim())
              .filter(Boolean)
              .slice(0, 12),
          })
        }
      />
      <TextField
        label={t('sheet.notes')}
        value={draft.notes}
        onChangeText={(notes) => set({ notes })}
        multiline
        maxLength={1000}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  glyph: { flexDirection: 'row', gap: 3, width: 44, justifyContent: 'center', alignItems: 'center' },
  diamond: { width: 10, height: 10, transform: [{ rotate: '45deg' }] },
});
