import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  BottomSheet,
  Button,
  Card,
  Chip,
  EmptyState,
  PressableScale,
  Section,
  Segmented,
  Stepper,
  StatBadge,
  Text,
  TextField,
  Toggle,
} from '@/components/ui';
import { SpellPicker } from '@/components/character/catalog/SpellPicker';
import { RulesText } from '@/components/compendium/RulesText';
import { toJson, type useCharacterState, type useUpdateCharacter } from '@/features/characters/api';
import { spellToSheet } from '@/features/compendium/addTo';
import type { SheetModel } from '@/features/characters/useSheet';
import { newEntryId } from '@/rules/character';
import type { Spell } from '@/rules/schemas';
import { formatBonus } from '@/rules/sheet';
import { maxSpellRank } from '@/rules/spells';
import { confirm, toast } from '@/stores/feedback';
import { useTheme } from '@/theme/ThemeProvider';

import type { StatTarget } from './StatSheet';

interface SpellsTabProps {
  model: SheetModel;
  canEdit: boolean;
  update: ReturnType<typeof useUpdateCharacter>;
  state: ReturnType<typeof useCharacterState>;
  onStat: (target: StatTarget) => void;
}

const ACTIONS: Spell['actions'][] = ['1', '2', '3', 'reaction', 'free', '1-3', 'long'];

export function SpellsTab({ model, canEdit, update, state, onStat }: SpellsTabProps) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const { sheet, character } = model;
  const sc = sheet.spellcasting;
  const [editing, setEditing] = useState<Spell | null>(null);
  const [picking, setPicking] = useState(false);
  const slotRanks = Object.entries(sc?.slots ?? {}).map(([r, n]) => [Number(r), n] as const);
  const byRank = new Map<number, Spell[]>();
  for (const spell of character.spells) byRank.set(spell.rank, [...(byRank.get(spell.rank) ?? []), spell]);
  const ranks = [...byRank.keys()].sort((a, b) => a - b);

  const toggleSlot = (rank: number, index: number) => {
    const used = character.spellSlotsUsed[String(rank)] ?? 0;
    const next = index < used ? index : index + 1;
    update.mutate({ spell_slots_used: toJson({ ...character.spellSlotsUsed, [String(rank)]: next }) });
  };

  const rest = async () => {
    const ok = await confirm({
      title: t('sheet.restTitle'),
      message: t('sheet.restMessage'),
      confirmLabel: t('sheet.rest'),
      icon: 'weather-night',
    });
    if (!ok) return;
    update.mutate({ spell_slots_used: toJson({}) });
    if (character.focusMax > 0) state.mutate({ op: 'setResources', focusPoints: character.focusMax });
  };

  const saveSpell = (spell: Spell) => {
    const exists = character.spells.some((s) => s.id === spell.id);
    update.mutate({
      spells: toJson(
        exists ? character.spells.map((s) => (s.id === spell.id ? spell : s)) : [...character.spells, spell],
      ),
    });
    setEditing(null);
  };

  const removeSpell = async (spell: Spell) => {
    const ok = await confirm({
      title: t('common.removeItem', { name: spell.name }),
      destructive: true,
      confirmLabel: t('common.remove'),
      icon: 'delete-outline',
    });
    if (!ok) return;
    update.mutate({ spells: toJson(character.spells.filter((s) => s.id !== spell.id)) });
    setEditing(null);
  };

  const blank = (): Spell => ({
    id: newEntryId('spell'),
    name: '',
    rank: 1,
    kind: 'spell',
    actions: '2',
    prepared: false,
    notes: '',
  });

  return (
    <View style={{ gap: spacing.lg }}>
      {sc ? (
        <>
          <View style={[styles.row, { gap: spacing.sm }]}>
            <StatBadge
              icon="auto-fix"
              label={t('sheet.spellAttack')}
              value={formatBonus(sc.attack.total)}
              tone="arcane"
              onPress={() => onStat({ label: t('sheet.spellAttack'), stat: sc.attack })}
            />
            <StatBadge
              label={t('sheet.spellDC')}
              value={sc.dc.dc}
              tone="arcane"
              onPress={() => onStat({ label: t('sheet.spellDC'), stat: sc.dc, dc: true })}
            />
            <StatBadge
              label={t('sheet.tradition')}
              value={sc.tradition ? t(`rules.traditions.${sc.tradition}`) : '—'}
              tone="text"
              size="sm"
            />
          </View>
          {slotRanks.length ? (
            <Section
              title={t('sheet.spellSlots')}
              action={
                canEdit ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    icon="weather-night"
                    label={t('sheet.rest')}
                    onPress={() => void rest()}
                  />
                ) : null
              }>
              <Card padding={spacing.md}>
                <View style={{ gap: spacing.sm }}>
                  {slotRanks.map(([rank, total]) => {
                    const used = Math.min(total, character.spellSlotsUsed[String(rank)] ?? 0);
                    return (
                      <View key={rank} style={[styles.row, { gap: spacing.md }]}>
                        <Text variant="label" style={styles.rankLabel}>
                          {t('sheet.rankN', { rank })}
                        </Text>
                        <View
                          style={[styles.row, { gap: spacing.sm }]}
                          accessible
                          accessibilityLabel={t('sheet.slotsA11y', { rank, free: total - used, total })}>
                          {Array.from({ length: total }, (_, i) => (
                            <PressableScale
                              key={i}
                              disabled={!canEdit}
                              hitSlop={6}
                              hapticKind="select"
                              onPress={() => toggleSlot(rank, i)}
                              style={[
                                styles.slot,
                                {
                                  borderColor: colors.arcane,
                                  backgroundColor: i < used ? 'transparent' : colors.arcane,
                                  opacity: i < used ? 0.45 : 1,
                                },
                              ]}
                            />
                          ))}
                        </View>
                      </View>
                    );
                  })}
                </View>
              </Card>
            </Section>
          ) : null}
        </>
      ) : (
        <Card tone="sunken">
          <Text color="textMuted">{t('sheet.noSpellcasting')}</Text>
        </Card>
      )}

      <Section
        title={t('sheet.spells')}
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
                onPress={() => setEditing(blank())}
              />
            </View>
          ) : null
        }>
        {character.spells.length === 0 ? (
          <EmptyState
            icon="book-open-variant"
            title={t('sheet.noSpells')}
            message={t('sheet.noSpellsHint')}
          />
        ) : (
          <View style={{ gap: spacing.md }}>
            {ranks.map((rank) => (
              <View key={rank} style={{ gap: spacing.xs }}>
                <Text variant="overline" color="arcane" uppercase>
                  {rank === 0 ? t('sheet.cantrips') : t('sheet.rankN', { rank })}
                </Text>
                {(byRank.get(rank) ?? []).map((spell) => (
                  <Card
                    key={spell.id}
                    padding={spacing.md}
                    onPress={canEdit ? () => setEditing(spell) : undefined}
                    accessibilityLabel={spell.name}>
                    <View style={[styles.row, { gap: spacing.sm }]}>
                      <View style={styles.flex}>
                        <Text variant="bodyStrong">{spell.name}</Text>
                        {spell.notes ? (
                          <Text variant="caption" color="textMuted" numberOfLines={2}>
                            {spell.notes}
                          </Text>
                        ) : null}
                      </View>
                      {spell.kind === 'focus' ? (
                        <Chip size="sm" tone="arcane" label={t('sheet.focus')} />
                      ) : null}
                      {spell.prepared ? (
                        <Chip size="sm" tone="success" icon="check" label={t('sheet.prepared')} />
                      ) : null}
                      <Chip size="sm" label={t(`sheet.actionCost.${spell.actions}`)} />
                    </View>
                  </Card>
                ))}
              </View>
            ))}
          </View>
        )}
      </Section>

      <BottomSheet
        visible={picking}
        onClose={() => setPicking(false)}
        title={t('catalog.catalogTitle')}
        subtitle={t('sheet.spells')}
        maxHeightRatio={0.92}>
        {picking ? (
          <SpellPicker
            tradition={sc?.tradition ?? null}
            maxRank={Math.max(1, maxSpellRank(character.level))}
            taken={new Set(character.spells.flatMap((s) => (s.ref ? [s.ref] : [])))}
            onPick={(row) => {
              update.mutate({ spells: toJson([...character.spells, spellToSheet(row)]) });
              toast(t('catalog.added', { name: row.n }), { tone: 'success', icon: 'auto-fix' });
            }}
          />
        ) : null}
      </BottomSheet>
      <SpellEditor
        spell={editing}
        maxRank={Math.max(1, maxSpellRank(character.level))}
        onClose={() => setEditing(null)}
        onSave={saveSpell}
        onRemove={(s) => void removeSpell(s)}
        isNew={!!editing && !character.spells.some((s) => s.id === editing.id)}
      />
    </View>
  );
}

function SpellEditor({
  spell,
  maxRank,
  isNew,
  onClose,
  onSave,
  onRemove,
}: {
  spell: Spell | null;
  maxRank: number;
  isNew: boolean;
  onClose: () => void;
  onSave: (spell: Spell) => void;
  onRemove: (spell: Spell) => void;
}) {
  const { t } = useTranslation();
  const [draft, setDraft] = useState<Spell | null>(spell);
  const [lastId, setLastId] = useState<string | null>(null);
  if ((spell?.id ?? null) !== lastId) {
    setLastId(spell?.id ?? null);
    setDraft(spell);
  }
  if (!spell || !draft) return null;
  const set = (patch: Partial<Spell>) => setDraft({ ...draft, ...patch });

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={isNew ? t('sheet.addSpell') : draft.name}
      footer={
        <>
          {!isNew ? (
            <Button
              variant="danger"
              icon="delete-outline"
              label={t('common.remove')}
              onPress={() => onRemove(spell)}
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
      <Segmented
        label={t('sheet.spellKind')}
        value={draft.kind}
        onChange={(kind) => set({ kind, rank: kind === 'cantrip' ? 0 : Math.max(1, draft.rank) })}
        options={[
          { value: 'cantrip', label: t('sheet.cantrip') },
          { value: 'spell', label: t('sheet.spell') },
          { value: 'focus', label: t('sheet.focus') },
        ]}
      />
      {draft.kind !== 'cantrip' ? (
        <Stepper
          label={t('sheet.rank')}
          value={draft.rank}
          onChange={(rank) => set({ rank })}
          min={1}
          max={Math.max(maxRank, draft.rank)}
        />
      ) : null}
      <View style={styles.chips}>
        {ACTIONS.map((a) => (
          <Chip
            key={a}
            label={t(`sheet.actionCost.${a}`)}
            selected={draft.actions === a}
            onPress={() => set({ actions: a })}
          />
        ))}
      </View>
      <Toggle label={t('sheet.prepared')} value={draft.prepared} onChange={(prepared) => set({ prepared })} />
      {draft.ref ? <RulesText kind="spells" id={draft.ref} /> : null}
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
  row: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  rankLabel: { width: 72 },
  slot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2 },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
