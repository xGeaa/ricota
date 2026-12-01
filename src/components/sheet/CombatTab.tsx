import { useTranslation } from 'react-i18next';

import { traitLabel } from '@/i18n/pf2eTerms';
import { StyleSheet, View } from 'react-native';

import { Card, Chip, Icon, Section, StatBadge, Text, Toggle } from '@/components/ui';
import type { SheetModel } from '@/features/characters/useSheet';
import { formatBonus, type StrikeData } from '@/rules/sheet';
import { useTheme } from '@/theme/ThemeProvider';

import type { StatTarget } from './StatSheet';

interface CombatTabProps {
  model: SheetModel;
  canEdit: boolean;
  onStat: (target: StatTarget) => void;
  onStrike: (strike: StrikeData, name: string) => void;
  onToggleShield: (raised: boolean) => void;
}

export function CombatTab({ model, canEdit, onStat, onStrike, onToggleShield }: CombatTabProps) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const { sheet, character } = model;
  const hasShield = character.inventory.some((i) => i.kind === 'shield' && i.worn);
  const down = (mods: { value: number }[]) =>
    mods.some((m) => m.value < 0) ? 'down' : mods.some((m) => m.value > 0) ? 'up' : null;

  return (
    <View style={{ gap: spacing.lg }}>
      <View style={[styles.badges, { gap: spacing.sm }]}>
        <StatBadge
          icon="shield-outline"
          label={t('sheet.ac')}
          value={sheet.ac.total}
          sublabel={sheet.ac.armorName ?? t('rules.armorCategories.unarmored')}
          modified={down(sheet.ac.modifiers.filter((m) => m.source !== 'shield'))}
          onPress={() => onStat({ label: t('sheet.ac'), stat: sheet.ac, dc: true })}
          style={styles.badge}
        />
        <StatBadge
          icon="eye-outline"
          label={t('sheet.perception')}
          value={formatBonus(sheet.perception.total)}
          sublabel={t('sheet.initiative')}
          modified={down(sheet.perception.modifiers)}
          onPress={() => onStat({ label: t('sheet.initiativeRoll'), stat: sheet.perception })}
          style={styles.badge}
        />
        <StatBadge
          icon="run"
          label={t('sheet.speed')}
          value={sheet.speed}
          sublabel={t('sheet.feet')}
          tone="text"
          style={styles.badge}
        />
        <StatBadge
          icon="target"
          label={t('sheet.classDC')}
          value={sheet.classDC.dc}
          tone="text"
          modified={down(sheet.classDC.modifiers)}
          onPress={() => onStat({ label: t('sheet.classDC'), stat: sheet.classDC, dc: true })}
          style={styles.badge}
        />
      </View>

      {hasShield ? (
        <Card padding={spacing.md}>
          <Toggle
            icon="shield-half-full"
            label={t('sheet.raiseShield')}
            description={t('sheet.raiseShieldHint', {
              bonus: character.inventory.find((i) => i.kind === 'shield' && i.worn)?.shield?.acBonus ?? 2,
            })}
            value={character.shieldRaised}
            onChange={onToggleShield}
            disabled={!canEdit}
          />
        </Card>
      ) : null}

      <Section title={t('sheet.saves')}>
        <View style={[styles.badges, { gap: spacing.sm }]}>
          {(['fortitude', 'reflex', 'will'] as const).map((s) => (
            <StatBadge
              key={s}
              label={t(`rules.saves.${s}`)}
              value={formatBonus(sheet.saves[s].total)}
              tone="info"
              modified={down(sheet.saves[s].modifiers)}
              onPress={() => onStat({ label: t(`rules.saves.${s}`), stat: sheet.saves[s] })}
              style={styles.flex}
            />
          ))}
        </View>
      </Section>

      <Section title={t('sheet.strikes')} caption={t('sheet.strikesHint')}>
        <View style={{ gap: spacing.sm }}>
          {sheet.strikes.map((strike) => (
            <StrikeCard key={strike.itemId} strike={strike} onStrike={onStrike} />
          ))}
        </View>
      </Section>

      {sheet.actionDelta !== 0 ? (
        <Card tone="danger" padding={spacing.md}>
          <Text variant="bodyStrong" color="danger">
            {t('sheet.actionDelta', { count: sheet.actionDelta })}
          </Text>
        </Card>
      ) : null}
    </View>
  );
}

function StrikeCard({
  strike,
  onStrike,
}: {
  strike: StrikeData;
  onStrike: (strike: StrikeData, name: string) => void;
}) {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const name = strike.itemId === 'fist' ? t('sheet.fist') : strike.name;
  return (
    <Card
      padding={spacing.md}
      onPress={() => onStrike(strike, name)}
      accessibilityLabel={t('sheet.strikeA11y', {
        name,
        attack: formatBonus(strike.attacks[0]),
        damage: strike.damageLabel,
      })}
      accessibilityHint={t('sheet.strikeHint')}>
      <View style={[styles.strikeHead, { gap: spacing.sm }]}>
        <View style={styles.flex}>
          <Text variant="subheading">{name}</Text>
          <Text variant="caption" color="textMuted">
            {[
              t(`rules.weaponCategories.${strike.category}`),
              strike.ranged ? t('sheet.ranged') : t('sheet.melee'),
              ...strike.traits.map(traitLabel),
            ].join(' · ')}
          </Text>
        </View>
        <Icon name="sword" color="accentStrong" />
      </View>
      <View style={[styles.attacks, { gap: spacing.sm, marginTop: spacing.sm }]}>
        {strike.attacks.map((value, i) => (
          <Chip key={i} size="sm" tone={i === 0 ? 'accent' : 'neutral'} label={formatBonus(value)} />
        ))}
        <Chip size="sm" tone="danger" icon="water" label={strike.damageLabel} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  badges: { flexDirection: 'row', flexWrap: 'wrap' },
  flex: { flex: 1 },
  badge: { flexGrow: 1, flexBasis: '40%', minWidth: 130 },
  strikeHead: { flexDirection: 'row', alignItems: 'center' },
  attacks: { flexDirection: 'row', flexWrap: 'wrap' },
});
