import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  BottomSheet,
  Button,
  Card,
  Chip,
  EmptyState,
  ProgressBar,
  Section,
  Segmented,
  Stepper,
  Text,
  TextField,
  Toggle,
} from '@/components/ui';
import { EquipmentPicker } from '@/components/character/catalog/EquipmentPicker';
import { RulesText } from '@/components/compendium/RulesText';
import { toJson, type useUpdateCharacter } from '@/features/characters/api';
import type { SheetModel } from '@/features/characters/useSheet';
import { newEntryId } from '@/rules/character';
import { inventoryFromCatalog, type CatalogItem, type EquipmentKind } from '@/rules/data/catalog';
import { ITEM_KINDS, type Currency, type InventoryItem } from '@/rules/schemas';
import { confirm, toast } from '@/stores/feedback';
import { useTheme } from '@/theme/ThemeProvider';

interface InventoryTabProps {
  model: SheetModel;
  canEdit: boolean;
  update: ReturnType<typeof useUpdateCharacter>;
}

const COINS: (keyof Currency)[] = ['pp', 'gp', 'sp', 'cp'];

const totalCp = (c: Currency): number => c.pp * 1000 + c.gp * 100 + c.sp * 10 + c.cp;

/** Pays a price, keeping platinum where possible and making change in gold, silver and copper. */
export function spend(currency: Currency, price: number): Currency {
  const left = Math.max(0, totalCp(currency) - price);
  const pp = Math.min(currency.pp, Math.floor(left / 1000));
  const rest = left - pp * 1000;
  return { pp, gp: Math.floor(rest / 100), sp: Math.floor((rest % 100) / 10), cp: rest % 10 };
}

export const bulkLabel = (bulk: number, t: (k: string) => string): string =>
  bulk === 0 ? '—' : bulk < 1 ? t('sheet.bulkLight') : String(bulk);

export function InventoryTab({ model, canEdit, update }: InventoryTabProps) {
  const { t } = useTranslation();
  const { colors, spacing } = useTheme();
  const { character, sheet } = model;
  const [editing, setEditing] = useState<InventoryItem | null>(null);
  const [coinDraft, setCoinDraft] = useState<Record<string, string>>({});
  const [shopping, setShopping] = useState(false);
  const [pay, setPay] = useState(true);
  const purse = totalCp(character.currency);

  const buy = (kind: EquipmentKind, entry: CatalogItem) => {
    const item = inventoryFromCatalog(kind, entry, newEntryId('item'));
    // New armor or shields are not worn automatically if one is already equipped.
    if (item.worn && character.inventory.some((i) => i.worn && i.kind === item.kind)) item.worn = false;
    if (pay && entry.price > purse) {
      toast(t('catalog.notEnoughMoney'), { tone: 'warning' });
      return;
    }
    update.mutate({
      inventory: toJson([...character.inventory, item]),
      ...(pay && entry.price ? { currency: toJson(spend(character.currency, entry.price)) } : {}),
    });
    toast(t('catalog.added', { name: entry.name }), { tone: 'success', icon: 'bag-personal-outline' });
  };

  const saveItems = (inventory: InventoryItem[]) => update.mutate({ inventory: toJson(inventory) });
  const toggle = (item: InventoryItem, key: 'worn' | 'invested') =>
    saveItems(character.inventory.map((i) => (i.id === item.id ? { ...i, [key]: !i[key] } : i)));

  const commitCoin = (coin: keyof Currency) => {
    const raw = coinDraft[coin];
    if (raw === undefined) return;
    const value = Math.max(0, Math.min(999999, Number(raw) || 0));
    update.mutate({ currency: toJson({ ...character.currency, [coin]: value }) });
    setCoinDraft((d) => {
      const next = { ...d };
      delete next[coin];
      return next;
    });
  };

  const saveItem = (item: InventoryItem) => {
    const exists = character.inventory.some((i) => i.id === item.id);
    saveItems(
      exists ? character.inventory.map((i) => (i.id === item.id ? item : i)) : [...character.inventory, item],
    );
    setEditing(null);
  };

  const removeItem = async (item: InventoryItem) => {
    const ok = await confirm({
      title: t('common.removeItem', { name: item.name }),
      destructive: true,
      confirmLabel: t('common.remove'),
      icon: 'delete-outline',
    });
    if (!ok) return;
    saveItems(character.inventory.filter((i) => i.id !== item.id));
    setEditing(null);
  };

  const blank = (): InventoryItem => ({
    id: newEntryId('item'),
    name: '',
    quantity: 1,
    bulk: 0.1,
    worn: false,
    invested: false,
    kind: 'gear',
  });

  return (
    <View style={{ gap: spacing.lg }}>
      <Section title={t('sheet.currency')}>
        <View style={[styles.coins, { gap: spacing.sm }]}>
          {COINS.map((coin) => (
            <View key={coin} style={styles.coin}>
              <TextField
                label={t(`sheet.coins.${coin}`)}
                value={coinDraft[coin] ?? String(character.currency[coin])}
                editable={canEdit}
                keyboardType="number-pad"
                onChangeText={(v) =>
                  setCoinDraft((d) => ({ ...d, [coin]: v.replace(/[^0-9]/g, '').slice(0, 6) }))
                }
                onBlur={() => commitCoin(coin)}
                onSubmitEditing={() => commitCoin(coin)}
              />
            </View>
          ))}
        </View>
      </Section>

      <Card tone={sheet.bulk.encumbered ? 'danger' : 'default'} padding={spacing.md}>
        <View style={{ gap: spacing.sm }}>
          <View style={styles.row}>
            <Text variant="bodyStrong" style={styles.flex}>
              {t('sheet.bulk')}
            </Text>
            <Text variant="mono">
              {sheet.bulk.total}
              {sheet.bulk.light ? ` + ${sheet.bulk.light}L` : ''} / {sheet.bulk.max}
            </Text>
          </View>
          <ProgressBar
            value={sheet.bulk.total}
            max={Math.max(1, sheet.bulk.max)}
            color={sheet.bulk.encumbered ? colors.danger : undefined}
            accessibilityLabel={t('sheet.bulk')}
          />
          <Text variant="caption" color={sheet.bulk.encumbered ? 'danger' : 'textMuted'}>
            {sheet.bulk.overMax
              ? t('sheet.overMax')
              : sheet.bulk.encumbered
                ? t('sheet.encumberedNow')
                : t('sheet.bulkHint', { at: sheet.bulk.encumberedAt + 1, max: sheet.bulk.max })}
          </Text>
          <Text variant="caption" color={sheet.investedCount > 10 ? 'danger' : 'textMuted'}>
            {t('sheet.invested', { count: sheet.investedCount })}
          </Text>
        </View>
      </Card>

      <Section
        title={t('sheet.items')}
        action={
          canEdit ? (
            <View style={styles.row}>
              <Button
                size="sm"
                variant="ghost"
                icon="storefront-outline"
                label={t('catalog.fromCatalog')}
                onPress={() => setShopping(true)}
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
        {character.inventory.length === 0 ? (
          <EmptyState
            icon="bag-personal-outline"
            title={t('sheet.noItems')}
            message={t('sheet.noItemsHint')}
          />
        ) : (
          <View style={{ gap: spacing.sm }}>
            {character.inventory.map((item) => (
              <Card
                key={item.id}
                padding={spacing.md}
                onPress={canEdit ? () => setEditing(item) : undefined}
                accessibilityLabel={`${item.name} ×${item.quantity}`}>
                <View style={styles.row}>
                  <View style={styles.flex}>
                    <Text variant="bodyStrong">
                      {item.name}
                      {item.quantity !== 1 ? ` ×${item.quantity}` : ''}
                    </Text>
                    <Text variant="caption" color="textMuted">
                      {[
                        t(`sheet.itemKinds.${item.kind}`),
                        `${t('sheet.bulk')} ${bulkLabel(item.bulk, t)}`,
                        item.weapon ? `d${item.weapon.damageDie} ${item.weapon.damageType}` : null,
                        item.armor ? t('sheet.acPlus', { value: item.armor.acBonus }) : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </View>
                </View>
                <View style={[styles.chips, { marginTop: spacing.sm }]}>
                  <Chip
                    size="sm"
                    icon="tshirt-crew-outline"
                    label={t('sheet.worn')}
                    selected={item.worn}
                    onPress={canEdit ? () => toggle(item, 'worn') : undefined}
                  />
                  <Chip
                    size="sm"
                    icon="star-circle-outline"
                    label={t('sheet.investedShort')}
                    selected={item.invested}
                    onPress={canEdit ? () => toggle(item, 'invested') : undefined}
                  />
                </View>
              </Card>
            ))}
          </View>
        )}
      </Section>

      <BottomSheet
        visible={shopping}
        onClose={() => setShopping(false)}
        title={t('catalog.catalogTitle')}
        subtitle={t('sheet.items')}
        maxHeightRatio={0.92}>
        {shopping ? (
          <View style={{ gap: spacing.md }}>
            <Toggle
              label={t('catalog.pay')}
              description={t('catalog.payHint')}
              value={pay}
              onChange={setPay}
            />
            <EquipmentPicker onAdd={buy} budgetLeft={pay ? purse : null} />
          </View>
        ) : null}
      </BottomSheet>
      <ItemEditor
        item={editing}
        isNew={!!editing && !character.inventory.some((i) => i.id === editing.id)}
        onClose={() => setEditing(null)}
        onSave={saveItem}
        onRemove={(i) => void removeItem(i)}
      />
    </View>
  );
}

function NumberField({
  label,
  value,
  onChange,
  min = 0,
  max = 999,
  allowNegative,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
  allowNegative?: boolean;
}) {
  const [text, setText] = useState(String(value));
  return (
    <TextField
      label={label}
      value={text}
      keyboardType={allowNegative ? 'numbers-and-punctuation' : 'number-pad'}
      onChangeText={(v) => {
        const clean = v.replace(allowNegative ? /[^0-9-]/g : /[^0-9]/g, '').slice(0, 4);
        setText(clean);
        const n = Number(clean);
        if (clean !== '' && clean !== '-' && Number.isFinite(n)) onChange(Math.max(min, Math.min(max, n)));
      }}
    />
  );
}

function ItemEditor({
  item,
  isNew,
  onClose,
  onSave,
  onRemove,
}: {
  item: InventoryItem | null;
  isNew: boolean;
  onClose: () => void;
  onSave: (item: InventoryItem) => void;
  onRemove: (item: InventoryItem) => void;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [draft, setDraft] = useState<InventoryItem | null>(item);
  const [lastId, setLastId] = useState<string | null>(null);
  if ((item?.id ?? null) !== lastId) {
    setLastId(item?.id ?? null);
    setDraft(item);
  }
  if (!item || !draft) return null;
  const set = (patch: Partial<InventoryItem>) => setDraft({ ...draft, ...patch });

  const setKind = (kind: InventoryItem['kind']) => {
    const next: InventoryItem = { ...draft, kind };
    if (kind === 'weapon' && !next.weapon)
      next.weapon = {
        category: 'simple',
        group: '',
        damageDie: 6,
        damageType: 'S',
        traits: [],
        range: null,
        potency: 0,
        striking: 0,
        damageBonus: 0,
      };
    if (kind === 'armor' && !next.armor)
      next.armor = {
        category: 'light',
        acBonus: 1,
        dexCap: 4,
        checkPenalty: 0,
        speedPenalty: 0,
        strength: null,
        potency: 0,
      };
    if (kind === 'shield' && !next.shield) next.shield = { acBonus: 2, hardness: 3, hpMax: 12, hp: 12 };
    if (kind === 'armor' || kind === 'shield') next.worn = true;
    setDraft(next);
  };

  const w = draft.weapon;
  const a = draft.armor;
  const s = draft.shield;

  return (
    <BottomSheet
      visible
      onClose={onClose}
      title={isNew ? t('sheet.addItem') : draft.name}
      footer={
        <>
          {!isNew ? (
            <Button
              variant="danger"
              icon="delete-outline"
              label={t('common.remove')}
              onPress={() => onRemove(item)}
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
        {ITEM_KINDS.map((k) => (
          <Chip
            key={k}
            label={t(`sheet.itemKinds.${k}`)}
            selected={draft.kind === k}
            onPress={() => setKind(k)}
          />
        ))}
      </View>
      <View style={[styles.row, { gap: spacing.md }]}>
        <View style={styles.flex}>
          <Stepper
            label={t('sheet.quantity')}
            value={draft.quantity}
            onChange={(quantity) => set({ quantity })}
            min={0}
            max={9999}
            compact
          />
        </View>
      </View>
      <Segmented
        label={t('sheet.bulk')}
        value={draft.bulk === 0 ? '0' : draft.bulk < 1 ? 'L' : String(Math.min(draft.bulk, 4))}
        onChange={(v) => set({ bulk: v === 'L' ? 0.1 : Number(v) })}
        options={[
          { value: '0', label: '—' },
          { value: 'L', label: 'L' },
          { value: '1', label: '1' },
          { value: '2', label: '2' },
          { value: '3', label: '3' },
          { value: '4', label: '4' },
        ]}
      />
      <Toggle label={t('sheet.worn')} value={draft.worn} onChange={(worn) => set({ worn })} />
      <Toggle
        label={t('sheet.investedShort')}
        description={t('sheet.investedHint')}
        value={draft.invested}
        onChange={(invested) => set({ invested })}
      />

      {draft.kind === 'weapon' && w ? (
        <Section title={t('sheet.weapon')}>
          <Segmented
            label={t('sheet.category')}
            value={w.category}
            onChange={(category) => set({ weapon: { ...w, category } })}
            options={(['unarmed', 'simple', 'martial', 'advanced'] as const).map((c) => ({
              value: c,
              label: t(`rules.weaponCategories.${c}`),
            }))}
          />
          <Segmented
            label={t('sheet.damageDie')}
            value={String(w.damageDie) as '6'}
            onChange={(v) => set({ weapon: { ...w, damageDie: Number(v) as 6 } })}
            options={['4', '6', '8', '10', '12'].map((d) => ({ value: d as '6', label: `d${d}` }))}
          />
          <Segmented
            label={t('sheet.damageType')}
            value={w.damageType}
            onChange={(damageType) => set({ weapon: { ...w, damageType } })}
            options={(['B', 'P', 'S'] as const).map((d) => ({
              value: d,
              label: t(`sheet.damageTypes.${d}`),
            }))}
          />
          <TextField
            label={t('sheet.traits')}
            hint={t('sheet.traitsHint')}
            value={w.traits.join(', ')}
            onChangeText={(v) =>
              set({
                weapon: {
                  ...w,
                  traits: v
                    .split(',')
                    .map((x) => x.trim().toLowerCase())
                    .filter(Boolean)
                    .slice(0, 16),
                },
              })
            }
            autoCapitalize="none"
          />
          <NumberField
            label={t('sheet.rangeFt')}
            value={w.range ?? 0}
            max={500}
            onChange={(n) => set({ weapon: { ...w, range: n >= 5 ? n : null } })}
          />
          <Stepper
            label={t('sheet.potency')}
            value={w.potency}
            onChange={(potency) => set({ weapon: { ...w, potency } })}
            min={0}
            max={3}
            compact
          />
          <Stepper
            label={t('sheet.striking')}
            value={w.striking}
            onChange={(striking) => set({ weapon: { ...w, striking } })}
            min={0}
            max={3}
            compact
          />
          <NumberField
            label={t('sheet.damageBonus')}
            value={w.damageBonus}
            min={-20}
            max={40}
            allowNegative
            onChange={(damageBonus) => set({ weapon: { ...w, damageBonus } })}
          />
        </Section>
      ) : null}

      {draft.kind === 'armor' && a ? (
        <Section title={t('sheet.armor')}>
          <Segmented
            label={t('sheet.category')}
            value={a.category}
            onChange={(category) => set({ armor: { ...a, category } })}
            options={(['light', 'medium', 'heavy'] as const).map((c) => ({
              value: c,
              label: t(`rules.armorCategories.${c}`),
            }))}
          />
          <NumberField
            label={t('sheet.acBonus')}
            value={a.acBonus}
            max={10}
            onChange={(acBonus) => set({ armor: { ...a, acBonus } })}
          />
          <NumberField
            label={t('sheet.dexCap')}
            value={a.dexCap ?? 10}
            max={10}
            onChange={(dexCap) => set({ armor: { ...a, dexCap } })}
          />
          <NumberField
            label={t('sheet.checkPenalty')}
            value={a.checkPenalty}
            min={-10}
            max={0}
            allowNegative
            onChange={(checkPenalty) => set({ armor: { ...a, checkPenalty } })}
          />
          <NumberField
            label={t('sheet.speedPenalty')}
            value={a.speedPenalty}
            min={-30}
            max={0}
            allowNegative
            onChange={(speedPenalty) => set({ armor: { ...a, speedPenalty } })}
          />
          <NumberField
            label={t('sheet.strengthReq')}
            value={a.strength ?? 0}
            max={30}
            onChange={(n) => set({ armor: { ...a, strength: n > 0 ? n : null } })}
          />
          <Stepper
            label={t('sheet.potency')}
            value={a.potency}
            onChange={(potency) => set({ armor: { ...a, potency } })}
            min={0}
            max={3}
            compact
          />
        </Section>
      ) : null}

      {draft.kind === 'shield' && s ? (
        <Section title={t('sheet.shield')}>
          <NumberField
            label={t('sheet.acBonus')}
            value={s.acBonus}
            max={5}
            onChange={(acBonus) => set({ shield: { ...s, acBonus } })}
          />
          <NumberField
            label={t('sheet.hardness')}
            value={s.hardness}
            max={30}
            onChange={(hardness) => set({ shield: { ...s, hardness } })}
          />
          <NumberField
            label={t('sheet.shieldHp')}
            value={s.hp}
            max={999}
            onChange={(hp) => set({ shield: { ...s, hp, hpMax: Math.max(s.hpMax, hp) } })}
          />
        </Section>
      ) : null}

      <TextField
        label={t('sheet.notes')}
        value={draft.notes ?? ''}
        onChangeText={(notes) => set({ notes })}
        multiline
        maxLength={500}
      />
      {draft.ref ? <RulesText kind="items" id={draft.ref} /> : null}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  coins: { flexDirection: 'row' },
  coin: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
