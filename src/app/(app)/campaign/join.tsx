import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { CharacterCard } from '@/components/character/CharacterCard';
import {
  Button,
  Card,
  EmptyState,
  Icon,
  Screen,
  Section,
  SkeletonCard,
  Text,
  TextField,
} from '@/components/ui';
import { useJoinCampaign, usePreviewCampaign } from '@/features/campaigns/api';
import { useMyCharacters, useMySeats } from '@/features/characters/api';
import { toAppError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { inviteCodeSchema } from '@/rules/schemas';
import { toast } from '@/stores/feedback';
import { useTheme } from '@/theme/ThemeProvider';

/** Join a table by invite code, then pick one of your characters. */
export default function JoinCampaign() {
  const { t } = useTranslation();
  const router = useRouter();
  const { spacing } = useTheme();
  const params = useLocalSearchParams<{ code?: string }>();
  const [code, setCode] = useState((params.code ?? '').toUpperCase().slice(0, 6));
  const [selected, setSelected] = useState<string | null>(null);
  const valid = inviteCodeSchema.safeParse(code).success;
  const preview = usePreviewCampaign(code, valid);
  const characters = useMyCharacters();
  const seats = useMySeats();
  const join = useJoinCampaign();
  const campaign = preview.data;

  const submit = () => {
    if (!selected || !campaign) return;
    join.mutate(
      { code, characterId: selected },
      {
        onSuccess: (campaignId) => {
          haptic('success');
          toast(t('join.joined', { name: campaign.name }), { tone: 'success', icon: 'castle' });
          router.replace({ pathname: '/campaign/[id]', params: { id: campaignId } });
        },
        onError: (e) => {
          haptic('error');
          toast(t(toAppError(e).key), { tone: 'danger' });
        },
      },
    );
  };

  return (
    <Screen
      footer={
        campaign && !campaign.is_gm ? (
          <Button
            size="lg"
            icon="login-variant"
            label={t('join.cta')}
            disabled={!selected}
            loading={join.isPending}
            onPress={submit}
            fullWidth
          />
        ) : undefined
      }>
      <Text variant="title" accessibilityRole="header">
        {t('join.title')}
      </Text>
      <Text color="textMuted">{t('join.subtitle')}</Text>
      <TextField
        label={t('join.code')}
        icon="ticket-outline"
        value={code}
        onChangeText={(v) => {
          setCode(
            v
              .toUpperCase()
              .replace(/[^A-Z0-9]/g, '')
              .slice(0, 6),
          );
          setSelected(null);
        }}
        autoCapitalize="characters"
        autoCorrect={false}
        autoFocus={!params.code}
        maxLength={6}
        placeholder="AMBR42"
        hint={t('join.codeHint')}
        error={code.length === 6 && !valid ? t('validation.inviteCode') : null}
      />

      {valid && preview.isPending ? <SkeletonCard lines={1} /> : null}
      {valid && preview.isError ? <Text color="danger">{t(toAppError(preview.error).key)}</Text> : null}
      {valid && preview.isSuccess && !campaign ? (
        <EmptyState
          icon="map-search-outline"
          title={t('errors.campaign_not_found')}
          message={t('join.notFoundHint')}
        />
      ) : null}

      {campaign ? (
        <>
          <Card tone="accent">
            <View style={{ flexDirection: 'row', gap: spacing.md, alignItems: 'center' }}>
              <Icon name="castle" size={32} color="accentStrong" />
              <View style={{ flex: 1 }}>
                <Text variant="heading">{campaign.name}</Text>
                <Text variant="caption" color="textMuted">
                  {t('join.preview', { gm: campaign.gm_name, count: campaign.player_count })}
                </Text>
              </View>
            </View>
          </Card>
          {campaign.is_gm ? (
            <EmptyState
              icon="crown-outline"
              title={t('errors.gm_cannot_join_as_player')}
              message={t('join.youAreGm')}
              action={{
                label: t('join.openTable'),
                onPress: () => router.replace({ pathname: '/campaign/[id]', params: { id: campaign.id } }),
              }}
            />
          ) : (
            <Section
              title={t('join.pickCharacter')}
              caption={campaign.is_member ? t('join.switchHint') : undefined}>
              {characters.isPending ? (
                <SkeletonCard />
              ) : !characters.data?.length ? (
                <EmptyState
                  icon="account-plus-outline"
                  title={t('join.noCharacters')}
                  message={t('join.noCharactersHint')}
                  action={{
                    label: t('characters.new'),
                    icon: 'plus',
                    onPress: () => router.push('/character/new'),
                  }}
                />
              ) : (
                <View style={{ gap: spacing.md }} accessibilityRole="radiogroup">
                  {characters.data.map((row) => {
                    const seat = seats.data?.[row.id];
                    const elsewhere = seat && seat.campaignId !== campaign.id;
                    return (
                      <CharacterCard
                        key={row.id}
                        row={row}
                        seatedIn={seat?.campaignName}
                        selected={selected === row.id}
                        disabledReason={elsewhere ? t('join.seatedElsewhere') : null}
                        onPress={() => {
                          haptic('select');
                          setSelected(row.id);
                        }}
                      />
                    );
                  })}
                </View>
              )}
            </Section>
          )}
        </>
      ) : null}
    </Screen>
  );
}
