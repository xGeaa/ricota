import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { EmptyState, Screen } from '@/components/ui';

export default function NotFound() {
  const { t } = useTranslation();
  const router = useRouter();
  return (
    <Screen>
      <EmptyState
        icon="map-marker-question-outline"
        title={t('errors.notFoundTitle')}
        message={t('errors.notFoundMessage')}
        action={{ label: t('common.goHome'), icon: 'home-outline', onPress: () => router.replace('/') }}
      />
    </Screen>
  );
}
