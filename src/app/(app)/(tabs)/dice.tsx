import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet } from 'react-native';

import { DiceRoller } from '@/components/dice/DiceRoller';
import { fromLocal, RollHistory } from '@/components/dice/RollHistory';
import { Button, Chip, Screen, Section, Text } from '@/components/ui';
import { useMyCampaigns } from '@/features/campaigns/api';
import { useLocalRolls } from '@/features/dice/api';

export default function DiceScreen() {
  const { t } = useTranslation();
  const campaigns = useMyCampaigns();
  const rolls = useLocalRolls((s) => s.rolls);
  const clear = useLocalRolls((s) => s.clear);
  const [campaignId, setCampaignId] = useState<string | null>(null);
  const selected = campaigns.data?.find((c) => c.id === campaignId);

  return (
    <Screen edgeTop>
      <Text variant="title" accessibilityRole="header">
        {t('dice.title')}
      </Text>
      <Text color="textMuted">{t('dice.subtitle')}</Text>
      {campaigns.data?.length ? (
        <Section title={t('dice.shareWith')}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
            <Chip
              label={t('dice.onlyMe')}
              icon="account-outline"
              selected={campaignId === null}
              onPress={() => setCampaignId(null)}
            />
            {campaigns.data.map((c) => (
              <Chip
                key={c.id}
                label={c.name}
                icon="castle"
                selected={campaignId === c.id}
                onPress={() => setCampaignId(c.id)}
              />
            ))}
          </ScrollView>
        </Section>
      ) : null}
      <DiceRoller
        key={campaignId ?? 'local'}
        campaignId={campaignId ?? undefined}
        isGm={selected?.role === 'gm'}
        characterId={selected?.characterId}
      />
      <Section
        title={t('dice.history')}
        action={
          rolls.length ? (
            <Button
              size="sm"
              variant="ghost"
              icon="delete-sweep-outline"
              label={t('dice.clear')}
              onPress={clear}
            />
          ) : null
        }>
        <RollHistory entries={rolls.map(fromLocal)} emptyMessage={t('dice.historyEmptyLocal')} />
      </Section>
    </Screen>
  );
}

const styles = StyleSheet.create({ chips: { gap: 8, paddingRight: 8 } });
