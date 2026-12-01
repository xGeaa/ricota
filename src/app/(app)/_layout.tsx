import { Stack } from 'expo-router';
import { useTranslation } from 'react-i18next';

export default function AppLayout() {
  const { t } = useTranslation();
  return (
    <Stack>
      <Stack.Screen name="(tabs)" options={{ headerShown: false, title: t('nav.home') }} />
      <Stack.Screen name="character/new" options={{ title: t('wizard.title'), presentation: 'card' }} />
      <Stack.Screen name="character/[id]/index" options={{ title: '' }} />
      <Stack.Screen
        name="character/[id]/level-up"
        options={{
          title: t('levelUp.title'),
          presentation: 'fullScreenModal',
          animation: 'fade_from_bottom',
        }}
      />
      <Stack.Screen name="campaign/new" options={{ title: t('campaigns.createTitle') }} />
      <Stack.Screen name="campaign/join" options={{ title: t('join.title') }} />
      <Stack.Screen name="campaign/[id]/index" options={{ title: '' }} />
      <Stack.Screen name="campaign/[id]/sheet/[characterId]" options={{ title: '' }} />
      <Stack.Screen name="compendium/[kind]/index" options={{ title: t('compendium.title') }} />
      <Stack.Screen name="compendium/[kind]/[id]" options={{ title: '' }} />
      <Stack.Screen name="whats-new" options={{ title: t('settings.whatsNew') }} />
    </Stack>
  );
}
