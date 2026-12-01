import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card, EmptyState, Icon, SkeletonCard, Text, type IconName } from '@/components/ui';
import { useEventLog, type EventLogEntry } from '@/features/campaigns/api';
import type { Json } from '@/lib/database.types';
import { useTheme } from '@/theme/ThemeProvider';

const ICONS: Record<string, IconName> = {
  hp_changed: 'heart-pulse',
  xp_awarded: 'star-shooting-outline',
  loot_given: 'treasure-chest',
  conditions_changed: 'alert-octagon-outline',
  resources_changed: 'star-outline',
  level_changed: 'arrow-up-bold-circle-outline',
  member_joined: 'account-plus-outline',
  member_left: 'account-minus-outline',
  member_removed: 'account-remove-outline',
  character_assigned: 'account-switch-outline',
  encounter_started: 'sword-cross',
  encounter_ended: 'flag-checkered',
  combat_started: 'play-circle-outline',
  turn_started: 'chevron-right-circle-outline',
  round_started: 'refresh',
  combatant_added: 'plus-circle-outline',
  combatant_removed: 'minus-circle-outline',
  combatant_delayed: 'timer-sand',
  combatant_resumed: 'play-circle-outline',
  initiative_changed: 'numeric',
  npc_hp_changed: 'skull-outline',
  npc_conditions_changed: 'skull-crossbones-outline',
};

type Payload = Record<string, Json | undefined>;
const obj = (v: Json | undefined): Payload =>
  v && typeof v === 'object' && !Array.isArray(v) ? (v as Payload) : {};
const num = (v: Json | undefined): number => (typeof v === 'number' ? v : 0);
const arr = (v: Json | undefined): Payload[] => (Array.isArray(v) ? v.map((x) => obj(x)) : []);

/** Human sentence for one log entry. */
export function describeEvent(entry: EventLogEntry, t: TFunction): string {
  const p = obj(entry.payload);
  const name = String(p.name ?? p.character ?? '');
  switch (entry.kind) {
    case 'hp_changed': {
      const from = obj(p.from);
      const to = obj(p.to);
      const delta = num(to.current) + num(to.temp) - (num(from.current) + num(from.temp));
      return delta < 0
        ? t('log.damage', { name, amount: -delta, hp: num(to.current) })
        : t('log.heal', { name, amount: delta, hp: num(to.current) });
    }
    case 'conditions_changed': {
      const label = (c: Payload) =>
        `${t(`rules.conditions.${String(c.id)}.name`)}${c.value ? ` ${num(c.value)}` : ''}`;
      const parts = [
        ...arr(p.added).map((c) => `+${label(c)}`),
        ...arr(p.changed).map((c) => `~${label(c)}`),
        ...arr(p.removed).map((c) => `−${label(c)}`),
      ];
      return t('log.conditions', { name, list: parts.join(', ') });
    }
    case 'resources_changed':
      return t('log.resources', { name });
    case 'npc_hp_changed': {
      const delta = num(p.to) - num(p.from);
      return delta < 0
        ? t('log.damage', { name, amount: -delta, hp: num(p.to) })
        : t('log.heal', { name, amount: delta, hp: num(p.to) });
    }
    case 'npc_conditions_changed':
      return p.removed
        ? t('log.npcConditionRemoved', { name, condition: t(`rules.conditions.${String(p.removed)}.name`) })
        : t('log.npcConditionSet', {
            name,
            condition: t(`rules.conditions.${String(p.set)}.name`),
            value: p.value ?? '',
          });
    case 'turn_started':
      return t('log.turn', { name, round: num(p.round) });
    case 'round_started':
      return t('log.round', { round: num(p.round) });
    case 'level_changed':
      return t('log.level', { name, level: num(p.to) });
    case 'xp_awarded':
      return t('log.xp', { name, amount: num(p.amount), level: num(p.level) });
    case 'loot_given': {
      const items = arr(p.items).map(
        (i) => `${String(i.name ?? '')}${num(i.quantity) > 1 ? ` ×${num(i.quantity)}` : ''}`,
      );
      const coins = Object.entries(obj(p.currency)).map(
        ([c, v]) => `${num(v)} ${t(`sheet.coinsShort.${c}`)}`,
      );
      return t('log.loot', { name, what: [...items, ...coins].join(', ') });
    }
    case 'encounter_ended':
      return t('log.encounter_ended', { name, rounds: num(p.rounds) });
    default:
      return t(`log.${entry.kind}`, { name });
  }
}

export function EventLog({ campaignId }: { campaignId: string }) {
  const { t, i18n } = useTranslation();
  const { spacing } = useTheme();
  const log = useEventLog(campaignId, true);
  const time = new Intl.DateTimeFormat(i18n.language, { hour: '2-digit', minute: '2-digit' });

  if (log.isPending) return <SkeletonCard lines={4} />;
  if (log.isError || !log.data)
    return (
      <EmptyState
        tone="danger"
        icon="cloud-alert"
        title={t('errors.loadFailed')}
        action={{ label: t('common.retry'), onPress: () => void log.refetch() }}
      />
    );
  if (log.data.length === 0)
    return <EmptyState icon="script-text-outline" title={t('log.empty')} message={t('log.emptyHint')} />;

  return (
    <Card padding={spacing.md}>
      <View style={{ gap: spacing.sm }}>
        {log.data.map((entry) => (
          <View
            key={entry.id}
            style={[styles.row, { gap: spacing.md }]}
            accessible
            accessibilityLabel={describeEvent(entry, t)}>
            <Icon
              name={ICONS[entry.kind] ?? 'circle-small'}
              size={18}
              color={entry.kind.includes('hp') ? 'danger' : 'accentStrong'}
            />
            <Text style={styles.flex}>{describeEvent(entry, t)}</Text>
            <Text variant="caption" color="textSubtle">
              {time.format(new Date(entry.created_at))}
            </Text>
          </View>
        ))}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  flex: { flex: 1 },
});
