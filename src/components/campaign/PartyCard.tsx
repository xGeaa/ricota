import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { ClassEmblem } from '@/components/character/ClassEmblem';
import { HpBar } from '@/components/character/HpBar';
import { Button, Card, Chip, Icon, Text } from '@/components/ui';
import { useCharacterState } from '@/features/characters/api';
import { sheetModelOf } from '@/features/characters/useSheet';
import type { CharacterRow } from '@/rules/character';
import { formatBonus } from '@/rules/sheet';
import { useFlashKey } from '@/stores/flash';
import { useTheme } from '@/theme/ThemeProvider';

interface PartyCardProps {
  row: CharacterRow;
  playerName?: string;
  /** GM (or owner) can apply quick HP changes from the card. */
  editable: boolean;
  isCurrentTurn?: boolean;
  onOpen: () => void;
}

/** Table overview of one PC: HP, defenses, conditions and key resources. */
export function PartyCard({ row, playerName, editable, isCurrentTurn, onOpen }: PartyCardProps) {
  const { t } = useTranslation();
  const { spacing, shadows } = useTheme();
  const flashKey = useFlashKey(row.id);
  const state = useCharacterState(row.id);
  const { sheet } = sheetModelOf(row);
  const max = sheet.hp.max;
  const conditions = sheet.conditions.filter((c) => !c.implied);

  return (
    <Card
      onPress={onOpen}
      flashKey={flashKey}
      tone={row.hp_current === 0 ? 'danger' : isCurrentTurn ? 'accent' : 'default'}
      style={isCurrentTurn ? shadows.glow : undefined}
      accessibilityLabel={t('gm.cardA11y', { name: row.name, hp: row.hp_current, max, ac: sheet.ac.total })}
      accessibilityHint={t('gm.openSheet')}>
      <View style={[styles.row, { gap: spacing.md }]}>
        <ClassEmblem classId={row.class_id} level={row.level} size={46} />
        <View style={styles.flex}>
          <Text variant="subheading" numberOfLines={1}>
            {row.name}
          </Text>
          <Text variant="caption" color="textMuted" numberOfLines={1}>
            {[playerName, t(`rules.classes.${row.class_id}.name`)].filter(Boolean).join(' · ')}
          </Text>
        </View>
        {isCurrentTurn ? <Icon name="sword-cross" color="accentStrong" /> : null}
      </View>

      <View style={{ marginTop: spacing.md, gap: spacing.sm }}>
        <HpBar current={row.hp_current} max={max} temp={row.hp_temp} dying={row.dying} />
        {editable ? (
          <View style={[styles.row, { gap: spacing.xs }]}>
            {[-5, -1, 1, 5].map((d) => (
              <Button
                key={d}
                size="sm"
                variant="secondary"
                label={d > 0 ? `+${d}` : `−${-d}`}
                accessibilityLabel={d < 0 ? t('sheet.damageN', { n: -d }) : t('sheet.healN', { n: d })}
                onPress={() => state.mutate({ op: 'adjustHp', delta: d, maxHp: max })}
                style={styles.flex}
              />
            ))}
          </View>
        ) : null}
        <View style={styles.stats}>
          <Stat label={t('sheet.acShort')} value={String(sheet.ac.total)} />
          <Stat label={t('sheet.fortShort')} value={formatBonus(sheet.saves.fortitude.total)} />
          <Stat label={t('sheet.refShort')} value={formatBonus(sheet.saves.reflex.total)} />
          <Stat label={t('sheet.willShort')} value={formatBonus(sheet.saves.will.total)} />
          <Stat label={t('sheet.percShort')} value={formatBonus(sheet.perception.total)} />
          {sheet.spellcasting ? (
            <Stat label={t('sheet.dcShort')} value={String(sheet.spellcasting.dc.dc)} />
          ) : null}
        </View>
        <View style={styles.chips}>
          <Chip
            size="sm"
            tone="accent"
            icon="star-outline"
            label={t('gm.heroPoints', { count: row.hero_points })}
          />
          {row.focus_max > 0 ? (
            <Chip size="sm" tone="arcane" icon="meditation" label={`${row.focus_points}/${row.focus_max}`} />
          ) : null}
          {row.wounded > 0 ? (
            <Chip size="sm" tone="danger" label={t('sheet.wounded')} value={row.wounded} />
          ) : null}
          {conditions.map((c) => (
            <Chip
              key={c.id}
              size="sm"
              tone="danger"
              label={t(`rules.conditions.${c.id}.name`)}
              value={c.value}
            />
          ))}
        </View>
      </View>
    </Card>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const { colors, radii } = useTheme();
  return (
    <View style={[styles.stat, { backgroundColor: colors.surfaceRaised, borderRadius: radii.sm }]}>
      <Text variant="overline" color="textSubtle">
        {label}
      </Text>
      <Text variant="bodyStrong">{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  stat: { minWidth: 52, alignItems: 'center', paddingVertical: 4, paddingHorizontal: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
});
