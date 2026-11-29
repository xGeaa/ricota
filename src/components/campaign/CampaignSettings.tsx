import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Share, StyleSheet, View } from 'react-native';

import { Button, Card, Chip, IconButton, Section, Text, TextField, Toggle } from '@/components/ui';
import { useUserId } from '@/features/auth/session';
import {
  useDeleteCampaign,
  useLeaveCampaign,
  useRegenerateInviteCode,
  useRemoveMember,
  useUpdateCampaign,
  type CampaignMember,
} from '@/features/campaigns/api';
import type { Tables } from '@/lib/database.types';
import { toAppError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { confirm, toast } from '@/stores/feedback';
import { useTheme } from '@/theme/ThemeProvider';

export function InviteCard({ campaign }: { campaign: Tables<'campaigns'> }) {
  const { t } = useTranslation();
  const { colors, radii, spacing } = useTheme();
  const regenerate = useRegenerateInviteCode(campaign.id);
  const link = Linking.createURL('/campaign/join', { queryParams: { code: campaign.invite_code } });

  return (
    <Card tone="accent">
      <View style={{ gap: spacing.md, alignItems: 'center' }}>
        <Text variant="overline" color="accentStrong" uppercase>
          {t('gm.inviteCode')}
        </Text>
        <View
          accessible
          accessibilityLabel={t('gm.inviteCodeA11y', { code: campaign.invite_code.split('').join(' ') })}
          style={[
            styles.code,
            { backgroundColor: colors.surfaceSunken, borderRadius: radii.md, borderColor: colors.accent },
          ]}>
          {campaign.invite_code.split('').map((ch, i) => (
            <Text key={i} variant="title" style={styles.codeChar}>
              {ch}
            </Text>
          ))}
        </View>
        <View style={[styles.row, { gap: spacing.sm }]}>
          <Button
            variant="secondary"
            icon="content-copy"
            label={t('gm.copy')}
            onPress={() => {
              Clipboard.setStringAsync(campaign.invite_code)
                .then(() => toast(t('gm.copied'), { tone: 'success' }))
                .catch(() => toast(t('errors.unknown'), { tone: 'danger' }));
            }}
          />
          <Button
            variant="secondary"
            icon="share-variant-outline"
            label={t('gm.share')}
            onPress={() => {
              Share.share({
                message: t('gm.shareMessage', { name: campaign.name, code: campaign.invite_code, link }),
              }).catch(() => undefined);
            }}
          />
          <IconButton
            icon="refresh"
            label={t('gm.regenerate')}
            variant="outlined"
            onPress={async () => {
              const ok = await confirm({
                title: t('gm.regenerateTitle'),
                message: t('gm.regenerateMessage'),
                confirmLabel: t('gm.regenerate'),
                icon: 'refresh',
              });
              if (ok)
                regenerate.mutate(undefined, {
                  onError: (e) => toast(t(toAppError(e).key), { tone: 'danger' }),
                });
            }}
          />
        </View>
      </View>
    </Card>
  );
}

export function CampaignSettings({
  campaign,
  members,
}: {
  campaign: Tables<'campaigns'>;
  members: CampaignMember[];
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { spacing } = useTheme();
  const update = useUpdateCampaign(campaign.id);
  const removeMember = useRemoveMember(campaign.id);
  const remove = useDeleteCampaign();
  const [name, setName] = useState(campaign.name);
  const [description, setDescription] = useState(campaign.description);
  const dirty = name.trim() !== campaign.name || description.trim() !== campaign.description;

  return (
    <View style={{ gap: spacing.lg }}>
      <InviteCard campaign={campaign} />

      <Section title={t('gm.players')}>
        <View style={{ gap: spacing.sm }}>
          {members
            .filter((m) => m.role === 'player')
            .map((m) => (
              <Card key={m.user_id} padding={spacing.md}>
                <View style={[styles.row, { gap: spacing.md }]}>
                  <View style={styles.flex}>
                    <Text variant="bodyStrong">{m.profile?.display_name ?? '—'}</Text>
                    <Text variant="caption" color="textMuted">
                      {m.character?.name ?? t('gm.noCharacter')}
                    </Text>
                  </View>
                  <IconButton
                    icon="account-remove-outline"
                    color="danger"
                    label={t('gm.removePlayer', { name: m.profile?.display_name ?? '' })}
                    onPress={async () => {
                      const ok = await confirm({
                        title: t('gm.removePlayerTitle', { name: m.profile?.display_name ?? '' }),
                        message: t('gm.removePlayerMessage'),
                        confirmLabel: t('common.remove'),
                        destructive: true,
                        icon: 'account-remove-outline',
                      });
                      if (ok)
                        removeMember.mutate(m.user_id, {
                          onError: (e) => toast(t(toAppError(e).key), { tone: 'danger' }),
                        });
                    }}
                  />
                </View>
              </Card>
            ))}
          {members.every((m) => m.role !== 'player') ? (
            <Text variant="caption" color="textSubtle">
              {t('gm.noPlayers')}
            </Text>
          ) : null}
        </View>
      </Section>

      <Section title={t('gm.campaign')}>
        <View style={{ gap: spacing.md }}>
          <TextField label={t('campaigns.name')} value={name} onChangeText={setName} maxLength={60} />
          <TextField
            label={t('campaigns.description')}
            value={description}
            onChangeText={setDescription}
            maxLength={500}
            multiline
          />
          {dirty ? (
            <Button
              icon="content-save-outline"
              label={t('common.save')}
              loading={update.isPending}
              disabled={!name.trim()}
              onPress={() =>
                update.mutate(
                  { name: name.trim(), description: description.trim() },
                  {
                    onSuccess: () => toast(t('settings.saved'), { tone: 'success' }),
                    onError: (e) => toast(t(toAppError(e).key), { tone: 'danger' }),
                  },
                )
              }
            />
          ) : null}
          <Card padding={spacing.md}>
            <Toggle
              icon="dice-multiple-outline"
              label={t('gm.shareDice')}
              description={t('gm.shareDiceHint')}
              value={campaign.share_dice_by_default}
              onChange={(share_dice_by_default) => update.mutate({ share_dice_by_default })}
            />
          </Card>
        </View>
      </Section>

      <Button
        variant="danger"
        icon="delete-forever-outline"
        label={t('gm.deleteCampaign')}
        fullWidth
        loading={remove.isPending}
        onPress={async () => {
          const ok = await confirm({
            title: t('gm.deleteTitle', { name: campaign.name }),
            message: t('gm.deleteMessage'),
            confirmLabel: t('common.delete'),
            destructive: true,
            icon: 'delete-forever-outline',
          });
          if (!ok) return;
          remove.mutate(campaign.id, {
            onSuccess: () => {
              haptic('warning');
              router.replace('/campaigns');
            },
            onError: (e) => toast(t(toAppError(e).key), { tone: 'danger' }),
          });
        }}
      />
    </View>
  );
}

export function PlayerInfo({
  campaign,
  members,
  onChangeCharacter,
}: {
  campaign: Tables<'campaigns'>;
  members: CampaignMember[];
  onChangeCharacter: () => void;
}) {
  const { t } = useTranslation();
  const router = useRouter();
  const { spacing } = useTheme();
  const userId = useUserId();
  const leave = useLeaveCampaign();
  const gm = members.find((m) => m.role === 'gm');

  return (
    <View style={{ gap: spacing.lg }}>
      <Card>
        <Text variant="heading">{campaign.name}</Text>
        {campaign.description ? <Text color="textMuted">{campaign.description}</Text> : null}
        <View style={[styles.row, { gap: spacing.sm, marginTop: spacing.md, flexWrap: 'wrap' }]}>
          <Chip
            icon="crown-outline"
            tone="accent"
            label={t('join.gmName', { name: gm?.profile?.display_name ?? '—' })}
          />
          <Chip icon="ticket-outline" label={campaign.invite_code} />
        </View>
      </Card>
      <Section title={t('gm.players')}>
        <View style={{ gap: spacing.xs }}>
          {members
            .filter((m) => m.role === 'player')
            .map((m) => (
              <Text key={m.user_id}>
                {m.profile?.display_name ?? '—'} · {m.character?.name ?? t('gm.noCharacter')}
                {m.user_id === userId ? ` (${t('common.you')})` : ''}
              </Text>
            ))}
        </View>
      </Section>
      <Button
        variant="secondary"
        icon="account-switch-outline"
        label={t('join.changeCharacter')}
        onPress={onChangeCharacter}
      />
      <Button
        variant="danger"
        icon="exit-run"
        label={t('campaigns.leave')}
        loading={leave.isPending}
        onPress={async () => {
          const ok = await confirm({
            title: t('campaigns.leaveTitle', { name: campaign.name }),
            message: t('campaigns.leaveMessage'),
            confirmLabel: t('campaigns.leave'),
            destructive: true,
            icon: 'exit-run',
          });
          if (!ok) return;
          leave.mutate(campaign.id, {
            onSuccess: () => {
              haptic('warning');
              router.replace('/campaigns');
            },
            onError: (e) => toast(t(toAppError(e).key), { tone: 'danger' }),
          });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  code: { flexDirection: 'row', gap: 10, paddingHorizontal: 18, paddingVertical: 10, borderWidth: 1.5 },
  codeChar: { fontVariant: ['tabular-nums'], letterSpacing: 2 },
});
