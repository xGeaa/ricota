import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { Logo } from '@/components/app/Logo';
import { Button, Card, Screen, Section, Segmented, Text, TextField, Toggle } from '@/components/ui';
import { useProfile, useSignOut, useUpdateProfile } from '@/features/auth/api';
import { useSession } from '@/features/auth/session';
import { toAppError } from '@/lib/errors';
import { APP_VERSION } from '@/lib/version';
import { fieldError } from '@/lib/validation';
import { displayNameSchema } from '@/rules/schemas';
import { confirm, toast } from '@/stores/feedback';
import { useSettings, type LanguagePreference, type ThemePreference } from '@/stores/settings';
import { useTheme } from '@/theme/ThemeProvider';

function DisplayNameForm({ initial }: { initial: string }) {
  const { t } = useTranslation();
  const updateProfile = useUpdateProfile();
  const [name, setName] = useState(initial);
  const nameError = fieldError(displayNameSchema, name, t);
  const dirty = name.trim() !== initial;

  const saveName = () => {
    if (nameError) return;
    updateProfile.mutate(
      { display_name: name.trim() },
      {
        onSuccess: () => toast(t('settings.saved'), { tone: 'success' }),
        onError: (e) => toast(t(toAppError(e).key), { tone: 'danger' }),
      },
    );
  };

  return (
    <>
      <TextField
        label={t('auth.displayName')}
        icon="account-outline"
        value={name}
        onChangeText={setName}
        maxLength={40}
        error={dirty ? nameError : null}
      />
      {dirty ? (
        <Button
          label={t('common.save')}
          icon="content-save-outline"
          onPress={saveName}
          loading={updateProfile.isPending}
        />
      ) : null}
    </>
  );
}

export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { spacing } = useTheme();
  const email = useSession((s) => s.session?.user.email);
  const profile = useProfile();
  const updateProfile = useUpdateProfile();
  const signOut = useSignOut();
  const settings = useSettings();

  const changeLanguage = (language: LanguagePreference) => {
    settings.setLanguage(language);
    if (language !== 'system') updateProfile.mutate({ locale: language });
  };

  const askSignOut = async () => {
    const ok = await confirm({
      title: t('settings.signOutTitle'),
      message: t('settings.signOutMessage'),
      confirmLabel: t('settings.signOut'),
      icon: 'logout',
    });
    if (ok) signOut.mutate();
  };

  return (
    <Screen edgeTop>
      <Text variant="title" accessibilityRole="header">
        {t('settings.title')}
      </Text>

      <Section title={t('settings.profile')}>
        <Card>
          <View style={{ gap: spacing.md }}>
            {profile.data ? (
              <DisplayNameForm key={profile.data.display_name} initial={profile.data.display_name} />
            ) : null}
            <Text variant="caption" color="textMuted">
              {t('settings.signedInAs', { email })}
            </Text>
          </View>
        </Card>
      </Section>

      <Section title={t('settings.appearance')}>
        <Card>
          <View style={{ gap: spacing.lg }}>
            <Segmented<ThemePreference>
              label={t('settings.theme')}
              value={settings.theme}
              onChange={settings.setTheme}
              options={[
                { value: 'dark', label: t('settings.themeDark'), icon: 'weather-night' },
                { value: 'light', label: t('settings.themeLight'), icon: 'white-balance-sunny' },
                { value: 'system', label: t('settings.system'), icon: 'cellphone' },
              ]}
            />
            <Segmented<LanguagePreference>
              label={t('settings.language')}
              value={settings.language}
              onChange={changeLanguage}
              options={[
                { value: 'es', label: 'Español' },
                { value: 'en', label: 'English' },
                { value: 'system', label: t('settings.system') },
              ]}
            />
          </View>
        </Card>
      </Section>

      <Section title={t('settings.play')}>
        <Card>
          <Toggle
            icon="vibrate"
            label={t('settings.haptics')}
            description={t('settings.hapticsHint')}
            value={settings.haptics}
            onChange={settings.setHaptics}
          />
          <Toggle
            icon="motion-pause-outline"
            label={t('settings.reduceMotion')}
            description={t('settings.reduceMotionHint')}
            value={settings.reduceMotion}
            onChange={settings.setReduceMotion}
          />
          <Toggle
            icon="share-variant-outline"
            label={t('settings.shareRolls')}
            description={t('settings.shareRollsHint')}
            value={settings.shareRollsByDefault}
            onChange={settings.setShareRollsByDefault}
          />
        </Card>
      </Section>

      <Section title={t('settings.reference')}>
        <Card>
          <Toggle
            icon="translate"
            label={t('settings.autoTranslate')}
            description={t('settings.autoTranslateHint')}
            value={settings.autoTranslate}
            onChange={settings.setAutoTranslate}
          />
        </Card>
      </Section>

      <Section title={t('settings.about')}>
        <Button
          variant="secondary"
          icon="gift-outline"
          label={t('settings.whatsNew')}
          onPress={() => router.push('/whats-new')}
          fullWidth
        />
        <Card>
          <View style={{ gap: spacing.md, alignItems: 'center' }}>
            <Logo size={64} />
            <Text variant="heading">Ricota {APP_VERSION}</Text>
            <Text variant="caption" color="textMuted" align="center">
              {t('settings.aboutText')}
            </Text>
            <Button
              variant="ghost"
              icon="book-open-page-variant-outline"
              label={t('settings.aon')}
              onPress={() => void WebBrowser.openBrowserAsync('https://2e.aonprd.com/')}
            />
            <Text variant="caption" color="textSubtle" align="center">
              {t('settings.license')}
            </Text>
          </View>
        </Card>
      </Section>

      <Button
        variant="danger"
        icon="logout"
        label={t('settings.signOut')}
        onPress={() => void askSignOut()}
        loading={signOut.isPending}
        fullWidth
      />
    </Screen>
  );
}
