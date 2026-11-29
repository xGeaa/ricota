import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';

import { Card, Screen, Text } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

import { Logo } from './Logo';

/** Shown when EXPO_PUBLIC_SUPABASE_* variables are missing. */
export function ConfigMissing() {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  return (
    <Screen edgeTop contentStyle={styles.center}>
      <Logo size={96} />
      <Text variant="title" align="center">
        {t('config.title')}
      </Text>
      <Text color="textMuted" align="center">
        {t('config.message')}
      </Text>
      <Card tone="sunken">
        <View style={{ gap: spacing.xs }}>
          <Text variant="mono">EXPO_PUBLIC_SUPABASE_URL</Text>
          <Text variant="mono">EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY</Text>
        </View>
      </Card>
      <Text variant="caption" color="textSubtle" align="center">
        {t('config.hint')}
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({ center: { justifyContent: 'center', alignItems: 'center' } });
