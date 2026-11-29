import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import {
  BottomSheet,
  Button,
  Card,
  Icon,
  PressableScale,
  ProgressBar,
  Segmented,
  Stepper,
  Text,
  TextField,
} from '@/components/ui';
import type { useCharacterState } from '@/features/characters/api';
import type { SheetModel } from '@/features/characters/useSheet';
import { haptic } from '@/lib/haptics';
import { useTheme } from '@/theme/ThemeProvider';

type StateMutation = ReturnType<typeof useCharacterState>;

interface HpPanelProps {
  model: SheetModel;
  state: StateMutation;
  editable: boolean;
}

const QUICK = [-5, -1, 1, 5] as const;

export function HpPanel({ model, state, editable }: HpPanelProps) {
  const { t } = useTranslation();
  const { colors, spacing, radii } = useTheme();
  const { row, sheet } = model;
  const [sheetOpen, setSheetOpen] = useState(false);
  const max = sheet.hp.max;
  const down = row.hp_current === 0;

  const quick = (delta: number) => {
    haptic(delta < 0 ? 'heavy' : 'tap');
    state.mutate({ op: 'adjustHp', delta, maxHp: max });
  };

  return (
    <Card tone={down ? 'danger' : 'default'}>
      <View style={{ gap: spacing.md }}>
        <PressableScale
          disabled={!editable}
          onPress={() => setSheetOpen(true)}
          accessibilityRole="button"
          accessibilityLabel={t('sheet.hpA11y', { current: row.hp_current, max, temp: row.hp_temp })}
          accessibilityHint={editable ? t('sheet.hpHint') : undefined}
          style={styles.hpHeader}>
          <View style={styles.hpNumbers}>
            <Icon name={down ? 'heart-broken' : 'heart'} size={28} color={down ? 'danger' : 'hpHigh'} />
            <Text variant="hero" style={styles.hpValue}>
              {row.hp_current}
            </Text>
            <Text variant="heading" color="textMuted">
              / {max}
            </Text>
            {row.hp_temp > 0 ? (
              <View style={[styles.temp, { backgroundColor: colors.infoSoft, borderRadius: radii.pill }]}>
                <Text variant="label" color="info">
                  +{row.hp_temp} {t('sheet.tempShort')}
                </Text>
              </View>
            ) : null}
          </View>
          {editable ? <Icon name="pencil-outline" size={20} color="textSubtle" /> : null}
        </PressableScale>
        <ProgressBar value={row.hp_current} max={max} extra={row.hp_temp} health height={14} />

        {editable ? (
          <View style={[styles.quickRow, { gap: spacing.sm }]}>
            {QUICK.map((d) => (
              <Button
                key={d}
                size="lg"
                variant={d < 0 ? 'secondary' : 'secondary'}
                label={d > 0 ? `+${d}` : `−${Math.abs(d)}`}
                accessibilityLabel={d < 0 ? t('sheet.damageN', { n: -d }) : t('sheet.healN', { n: d })}
                onPress={() => quick(d)}
                style={[styles.quick, { borderColor: d < 0 ? colors.danger : colors.success }]}
              />
            ))}
          </View>
        ) : null}

        <View style={[styles.resources, { gap: spacing.lg }]}>
          <Resource
            label={t('sheet.dying')}
            value={row.dying}
            max={sheet.dyingMax}
            tone="danger"
            editable={editable}
            onChange={(dying) => state.mutate({ op: 'setResources', dying })}
          />
          <Resource
            label={t('sheet.wounded')}
            value={row.wounded}
            max={3}
            tone="danger"
            editable={editable}
            onChange={(wounded) => state.mutate({ op: 'setResources', wounded })}
          />
          <Resource
            label={t('sheet.heroPoints')}
            value={row.hero_points}
            max={3}
            tone="accent"
            editable={editable}
            onChange={(heroPoints) => state.mutate({ op: 'setResources', heroPoints })}
          />
          {row.focus_max > 0 ? (
            <Resource
              label={t('sheet.focusPoints')}
              value={row.focus_points}
              max={row.focus_max}
              tone="arcane"
              editable={editable}
              onChange={(focusPoints) => state.mutate({ op: 'setResources', focusPoints })}
            />
          ) : null}
        </View>
        {row.dying > 0 ? (
          <Text variant="caption" color="danger" accessibilityLiveRegion="polite">
            {t('sheet.dyingHint', { value: row.dying, max: sheet.dyingMax })}
          </Text>
        ) : null}
      </View>
      <HpAdjustSheet visible={sheetOpen} onClose={() => setSheetOpen(false)} model={model} state={state} />
    </Card>
  );
}

function Resource({
  label,
  value,
  max,
  tone,
  editable,
  onChange,
}: {
  label: string;
  value: number;
  max: number;
  tone: 'danger' | 'accent' | 'arcane';
  editable: boolean;
  onChange: (value: number) => void;
}) {
  const { colors } = useTheme();
  const color = tone === 'danger' ? colors.danger : tone === 'arcane' ? colors.arcane : colors.accent;
  return (
    <View style={styles.resource}>
      <Text variant="overline" color="textSubtle" uppercase>
        {label}
      </Text>
      <View
        style={styles.pips}
        accessible
        accessibilityRole="adjustable"
        accessibilityLabel={label}
        accessibilityValue={{ min: 0, max, now: value }}
        accessibilityActions={editable ? [{ name: 'increment' }, { name: 'decrement' }] : undefined}
        onAccessibilityAction={(e) => {
          if (e.nativeEvent.actionName === 'increment' && value < max) onChange(value + 1);
          if (e.nativeEvent.actionName === 'decrement' && value > 0) onChange(value - 1);
        }}>
        {Array.from({ length: max }, (_, i) => (
          <PressableScale
            key={i}
            disabled={!editable}
            hapticKind="select"
            hitSlop={8}
            importantForAccessibility="no"
            accessibilityElementsHidden
            onPress={() => onChange(i < value ? i : i + 1)}
            style={[
              styles.pip,
              {
                borderColor: i < value ? color : colors.borderStrong,
                backgroundColor: i < value ? color : 'transparent',
              },
            ]}
          />
        ))}
      </View>
    </View>
  );
}

type AdjustMode = 'damage' | 'heal' | 'temp' | 'set';

function HpAdjustSheet({
  visible,
  onClose,
  model,
  state,
}: {
  visible: boolean;
  onClose: () => void;
  model: SheetModel;
  state: StateMutation;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const [mode, setMode] = useState<AdjustMode>('damage');
  const [amount, setAmount] = useState('');
  const n = Number(amount);
  const valid = amount !== '' && Number.isInteger(n) && n >= 0 && n <= 9999;
  const max = model.sheet.hp.max;

  const apply = () => {
    if (!valid) return;
    if (mode === 'damage') state.mutate({ op: 'adjustHp', delta: -n, maxHp: max });
    else if (mode === 'heal') state.mutate({ op: 'adjustHp', delta: n, maxHp: max });
    else if (mode === 'temp') state.mutate({ op: 'setHp', current: model.row.hp_current, temp: n });
    else state.mutate({ op: 'setHp', current: n, maxHp: max });
    haptic(mode === 'damage' ? 'heavy' : 'success');
    setAmount('');
    onClose();
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      title={t('sheet.adjustHp')}
      subtitle={t('sheet.hpValue', { current: model.row.hp_current, max })}
      footer={
        <Button
          style={{ flex: 1 }}
          size="lg"
          label={t(`sheet.adjust.${mode}`)}
          disabled={!valid}
          onPress={apply}
          icon="check"
        />
      }>
      <Segmented<AdjustMode>
        label={t('sheet.adjustMode')}
        value={mode}
        onChange={setMode}
        options={[
          { value: 'damage', label: t('sheet.adjust.damageShort'), icon: 'sword' },
          { value: 'heal', label: t('sheet.adjust.healShort'), icon: 'medical-bag' },
          { value: 'temp', label: t('sheet.adjust.tempShort'), icon: 'shield-plus-outline' },
          { value: 'set', label: t('sheet.adjust.setShort'), icon: 'equal' },
        ]}
      />
      <TextField
        label={t('sheet.amount')}
        value={amount}
        onChangeText={(v) => setAmount(v.replace(/[^0-9]/g, '').slice(0, 4))}
        keyboardType="number-pad"
        autoFocus
        returnKeyType="done"
        onSubmitEditing={apply}
      />
      <View style={[styles.quickRow, { gap: spacing.sm }]}>
        {[1, 2, 5, 10, 15, 20].map((v) => (
          <Button
            key={v}
            size="sm"
            variant="secondary"
            label={`${v}`}
            onPress={() => setAmount(String((Number(amount) || 0) + v))}
          />
        ))}
      </View>
      {mode === 'temp' ? (
        <Text variant="caption" color="textMuted">
          {t('sheet.tempHint')}
        </Text>
      ) : null}
      <Stepper
        label={t('sheet.amount')}
        value={Number(amount) || 0}
        onChange={(v) => setAmount(String(v))}
        min={0}
        max={9999}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  hpHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hpNumbers: { flexDirection: 'row', alignItems: 'baseline', gap: 8, flexWrap: 'wrap', flex: 1 },
  hpValue: { fontSize: 44, lineHeight: 52 },
  temp: { paddingHorizontal: 10, paddingVertical: 2, alignSelf: 'center' },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap' },
  quick: { flex: 1, minWidth: 64 },
  resources: { flexDirection: 'row', flexWrap: 'wrap' },
  resource: { gap: 6 },
  pips: { flexDirection: 'row', gap: 10 },
  pip: { width: 22, height: 22, borderWidth: 2, transform: [{ rotate: '45deg' }], borderRadius: 4 },
});
