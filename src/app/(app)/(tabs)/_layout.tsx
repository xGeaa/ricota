import { Tabs } from 'expo-router/js-tabs';
import { useTranslation } from 'react-i18next';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WhatsNewSheet } from '@/components/app/ReleaseNotes';
import { Icon, type IconName } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

const TABS: { name: string; icon: IconName; activeIcon: IconName; label: string }[] = [
  { name: 'index', icon: 'account-group-outline', activeIcon: 'account-group', label: 'nav.characters' },
  { name: 'campaigns', icon: 'castle', activeIcon: 'castle', label: 'nav.campaigns' },
  {
    name: 'compendium',
    icon: 'book-open-page-variant-outline',
    activeIcon: 'book-open-page-variant',
    label: 'nav.compendium',
  },
  { name: 'settings', icon: 'cog-outline', activeIcon: 'cog', label: 'nav.settings' },
];

export default function TabsLayout() {
  const { t } = useTranslation();
  const { colors, fonts } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <>
      <Tabs
        screenOptions={{
          headerShown: false,
          sceneStyle: { backgroundColor: colors.background },
          tabBarActiveTintColor: colors.accentStrong,
          tabBarInactiveTintColor: colors.textSubtle,
          tabBarLabelStyle: { fontFamily: fonts.bodyMedium, fontSize: 12 },
          tabBarStyle: {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            height: 60 + insets.bottom,
            paddingTop: 6,
          },
        }}>
        {TABS.map((tab) => (
          <Tabs.Screen
            key={tab.name}
            name={tab.name}
            options={{
              title: t(tab.label),
              tabBarAccessibilityLabel: t(tab.label),
              tabBarIcon: ({ focused, color, size }) => (
                <Icon
                  name={focused ? tab.activeIcon : tab.icon}
                  size={size}
                  rawColor={typeof color === 'string' ? color : colors.textSubtle}
                />
              ),
            }}
          />
        ))}
      </Tabs>
      <WhatsNewSheet />
    </>
  );
}
