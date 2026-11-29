import type { ErrorBoundaryProps } from 'expo-router';
import { useTranslation } from 'react-i18next';

import { EmptyState, Screen } from '@/components/ui';

/** Route-level error boundary (exported from the root layout). */
export function ErrorBoundary({ retry }: ErrorBoundaryProps) {
  const { t } = useTranslation();
  return (
    <Screen edgeTop>
      <EmptyState
        tone="danger"
        icon="dice-d20-outline"
        title={t('errors.crashTitle')}
        message={t('errors.crashMessage')}
        action={{ label: t('common.retry'), icon: 'refresh', onPress: () => void retry() }}
      />
    </Screen>
  );
}
