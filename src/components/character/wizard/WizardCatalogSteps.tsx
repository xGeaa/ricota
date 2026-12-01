import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Button, Card, Chip, IconButton, ProgressBar, Section, Text, TextField } from '@/components/ui';
import { useEquipmentCatalog } from '@/features/catalog/api';
import { backgroundFeats, cartTotal, featSlots, STARTING_BUDGET_CP } from '@/features/characters/draft';
import { heritageById } from '@/rules/data/ancestries';
import type { CatalogFeat, CatalogItem, EquipmentKind, FeatType } from '@/rules/data/catalog';
import type { Feat } from '@/rules/schemas';
import { useCharacterDraft } from '@/stores/characterDraft';
import { useTheme } from '@/theme/ThemeProvider';

import { EquipmentPicker, usePriceLabel } from '../catalog/EquipmentPicker';
import { FeatPicker } from '../catalog/FeatPicker';

const ALL_TYPES: FeatType[] = ['ancestry', 'class', 'skill', 'general'];

export function FeatsStep() {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { draft, update } = useCharacterDraft();
  const [custom, setCustom] = useState('');
  const slots = featSlots(draft);
  const fromBackground = backgroundFeats(draft);
  const types = draft.freeMode ? ALL_TYPES : slots.map((s) => s.type);
  // Versatile heritages (changeling, nephilim…) have their own ancestry feats.
  const heritage = heritageById(draft.heritageId);
  const ancestryOwners = [draft.ancestryId ?? '', ...(heritage && !heritage.ancestry ? [heritage.id] : [])];

  const add = (feat: CatalogFeat) => {
    const slot = slots.find((s) => s.type === feat.type);
    const sameType = draft.feats.filter((f) => f.type === feat.type);
    // Outside free mode a full slot is replaced instead of growing the list.
    const keep =
      !draft.freeMode && slot && sameType.length >= slot.count
        ? draft.feats.filter((f) => f !== sameType[0])
        : draft.feats;
    update({
      feats: [
        ...keep,
        {
          id: `pick-${feat.id}`.slice(0, 40),
          ref: feat.id,
          name: feat.name.slice(0, 60),
          type: feat.type,
          level: feat.level,
          notes: '',
        },
      ],
    });
  };
  const remove = (feat: Feat) => update({ feats: draft.feats.filter((f) => f !== feat) });
  const addCustom = () => {
    const name = custom.trim();
    if (!name) return;
    update({
      feats: [
        ...draft.feats,
        {
          id: `custom-${Date.now().toString(36)}`,
          name: name.slice(0, 60),
          type: 'bonus',
          level: 1,
          notes: '',
        },
      ],
    });
    setCustom('');
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <Card tone="sunken">
        <View style={{ gap: spacing.sm }}>
          {slots.map((slot) => {
            const count = draft.feats.filter((f) => f.type === slot.type).length;
            return (
              <View key={slot.type} style={styles.row}>
                <Text style={styles.flex}>{t(`catalog.featTypes.${slot.type}`)}</Text>
                <Text variant="caption" color={count === slot.count ? 'success' : 'accentStrong'}>
                  {t('wizard.picked', { count, max: slot.count })}
                </Text>
              </View>
            );
          })}
          {fromBackground.map((f) => (
            <View key={f.id} style={styles.row}>
              <Text style={styles.flex} color="textMuted">
                {t('wizard.backgroundFeat', { name: f.name })}
              </Text>
              <Chip size="sm" tone="success" icon="lock-outline" label={t('wizard.automatic')} />
            </View>
          ))}
        </View>
      </Card>

      {draft.feats.length ? (
        <Section title={t('wizard.chosenFeats')}>
          <View style={styles.chips}>
            {draft.feats.map((f) => (
              <Chip
                key={f.id}
                tone="accent"
                label={`${f.name} · ${t(`catalog.featTypes.${f.type === 'bonus' ? 'custom' : f.type}`)}`}
                onRemove={() => remove(f)}
                removeLabel={t('common.removeNamed', { name: f.name })}
              />
            ))}
          </View>
        </Section>
      ) : null}

      <FeatPicker
        types={types}
        ancestryOwners={ancestryOwners}
        classId={draft.classId}
        maxLevel={1}
        taken={new Set(draft.feats.flatMap((f) => (f.ref ? [f.ref] : [])))}
        onPick={add}
        allowAny={draft.freeMode}
      />

      <Section title={t('wizard.customFeat')} caption={t('wizard.customFeatHint')}>
        <View style={[styles.row, { gap: spacing.sm }]}>
          <View style={styles.flex}>
            <TextField
              label={t('sheet.featName')}
              value={custom}
              onChangeText={setCustom}
              maxLength={60}
              onSubmitEditing={addCustom}
            />
          </View>
          <IconButton icon="plus" variant="filled" label={t('common.add')} onPress={addCustom} />
        </View>
      </Section>
    </View>
  );
}

export function EquipmentStep() {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const price = usePriceLabel();
  const { draft, update } = useCharacterDraft();
  const catalog = useEquipmentCatalog();
  const spent = cartTotal(draft, catalog.data ?? null);
  const left = STARTING_BUDGET_CP - spent;

  const find = (kind: EquipmentKind, ref: string) =>
    (catalog.data?.[kind] as readonly CatalogItem[] | undefined)?.find((x) => x.id === ref);

  const add = (kind: EquipmentKind, item: CatalogItem) => {
    const existing = draft.items.find((i) => i.kind === kind && i.ref === item.id);
    update({
      items: existing
        ? draft.items.map((i) => (i === existing ? { ...i, quantity: i.quantity + 1 } : i))
        : [...draft.items, { kind, ref: item.id, quantity: 1 }],
    });
  };
  const change = (index: number, delta: number) => {
    update({
      items: draft.items.flatMap((item, i) => {
        if (i !== index) return [item];
        const quantity = item.quantity + delta;
        return quantity > 0 ? [{ ...item, quantity }] : [];
      }),
    });
  };

  return (
    <View style={{ gap: spacing.lg }}>
      <Card tone={left < 0 ? 'danger' : 'sunken'}>
        <View style={{ gap: spacing.sm }}>
          <View style={styles.row}>
            <Text variant="subheading" style={styles.flex}>
              {t('wizard.budget')}
            </Text>
            <Text variant="mono" color={left < 0 ? 'danger' : 'success'}>
              {left < 0 ? `−${price(-left)}` : price(left)}
            </Text>
          </View>
          <ProgressBar
            value={Math.min(spent, STARTING_BUDGET_CP)}
            max={STARTING_BUDGET_CP}
            height={6}
            accessibilityLabel={t('wizard.budgetA11y', {
              spent: price(spent),
              total: price(STARTING_BUDGET_CP),
            })}
          />
          <Text variant="caption" color="textMuted">
            {draft.freeMode ? t('wizard.budgetFree') : t('wizard.budgetHint')}
          </Text>
        </View>
      </Card>

      {draft.items.length ? (
        <Section title={t('wizard.cart')}>
          {draft.items.map((pick, index) => {
            const item = find(pick.kind, pick.ref);
            if (!item) return null;
            return (
              <View key={`${pick.kind}-${pick.ref}`} style={[styles.row, { gap: spacing.sm }]}>
                <View style={styles.flex}>
                  <Text variant="bodyStrong">{item.name}</Text>
                  <Text variant="caption" color="textMuted">
                    {`${pick.quantity} × ${price(item.price)}`}
                  </Text>
                </View>
                <IconButton
                  icon="minus"
                  label={t('wizard.less', { name: item.name })}
                  onPress={() => change(index, -1)}
                />
                <Text variant="mono">{pick.quantity}</Text>
                <IconButton
                  icon="plus"
                  label={t('wizard.more', { name: item.name })}
                  onPress={() => change(index, 1)}
                />
              </View>
            );
          })}
          <Button
            variant="ghost"
            icon="delete-outline"
            label={t('wizard.emptyCart')}
            onPress={() => update({ items: [] })}
          />
        </Section>
      ) : (
        <Text color="textMuted">{t('wizard.cartEmpty')}</Text>
      )}

      <EquipmentPicker
        onAdd={add}
        budgetLeft={draft.freeMode ? null : left}
        maxLevel={draft.freeMode ? undefined : 1}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
