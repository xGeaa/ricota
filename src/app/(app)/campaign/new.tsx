import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Button, Card, Screen, Text, TextField } from '@/components/ui';
import { useCreateCampaign } from '@/features/campaigns/api';
import { toAppError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { fieldError } from '@/lib/validation';
import { campaignNameSchema } from '@/rules/schemas';
import { toast } from '@/stores/feedback';

export default function NewCampaign() {
  const { t } = useTranslation();
  const router = useRouter();
  const create = useCreateCampaign();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [touched, setTouched] = useState(false);
  const error = fieldError(campaignNameSchema, name, t);

  const submit = () => {
    setTouched(true);
    if (error) return haptic('error');
    create.mutate(
      { name: name.trim(), description: description.trim() },
      {
        onSuccess: (campaign) => {
          haptic('success');
          toast(t('campaigns.created'), {
            tone: 'success',
            description: t('campaigns.createdHint', { code: campaign.invite_code }),
            icon: 'crown-outline',
          });
          router.replace({ pathname: '/campaign/[id]', params: { id: campaign.id } });
        },
        onError: (e) => toast(t(toAppError(e).key), { tone: 'danger' }),
      },
    );
  };

  return (
    <Screen
      footer={
        <Button
          size="lg"
          icon="crown-outline"
          label={t('campaigns.createCta')}
          onPress={submit}
          loading={create.isPending}
          fullWidth
        />
      }>
      <Text variant="title" accessibilityRole="header">
        {t('campaigns.createTitle')}
      </Text>
      <Text color="textMuted">{t('campaigns.createSubtitle')}</Text>
      <TextField
        label={t('campaigns.name')}
        icon="castle"
        value={name}
        onChangeText={setName}
        maxLength={60}
        autoFocus
        error={touched ? error : null}
        returnKeyType="next"
      />
      <TextField
        label={t('campaigns.description')}
        value={description}
        onChangeText={setDescription}
        maxLength={500}
        multiline
        hint={t('campaigns.descriptionHint')}
      />
      <Card tone="sunken">
        <Text variant="caption" color="textMuted">
          {t('campaigns.gmExplainer')}
        </Text>
      </Card>
    </Screen>
  );
}
