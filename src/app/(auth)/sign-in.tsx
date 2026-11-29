import { Link, useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';

import { AuthShell, FormError } from '@/components/app/AuthShell';
import { Button, Text, TextField } from '@/components/ui';
import type { TextInputRef } from '@/components/ui/TextField';
import { useSignIn } from '@/features/auth/api';
import { toAppError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { fieldError } from '@/lib/validation';
import { emailSchema } from '@/rules/schemas';
import { useTheme } from '@/theme/ThemeProvider';

export default function SignIn() {
  const { t } = useTranslation();
  const { spacing } = useTheme();
  const router = useRouter();
  const signIn = useSignIn();
  const passwordRef = useRef<TextInputRef>(null);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);

  const emailError = touched ? fieldError(emailSchema, email.trim(), t) : null;
  const passwordError = touched && !password ? t('validation.required') : null;

  const submit = () => {
    setTouched(true);
    if (fieldError(emailSchema, email.trim(), t) || !password) {
      haptic('error');
      return;
    }
    signIn.mutate(
      { email, password },
      {
        onSuccess: () => {
          haptic('success');
          router.replace('/');
        },
        onError: () => haptic('error'),
      },
    );
  };

  return (
    <AuthShell title={t('auth.signInTitle')} subtitle={t('auth.signInSubtitle')}>
      <TextField
        testID="email"
        label={t('auth.email')}
        icon="email-outline"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        textContentType="emailAddress"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        error={emailError}
      />
      <TextField
        ref={passwordRef}
        testID="password"
        label={t('auth.password')}
        icon="lock-outline"
        value={password}
        onChangeText={setPassword}
        secure
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={submit}
        error={passwordError}
      />
      <FormError message={signIn.error ? t(toAppError(signIn.error).key) : null} />
      <Button
        label={t('auth.signIn')}
        icon="login"
        size="lg"
        fullWidth
        loading={signIn.isPending}
        onPress={submit}
      />
      <Link href="/forgot-password" asChild>
        <Button variant="ghost" label={t('auth.forgotPassword')} />
      </Link>
      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'center',
          alignItems: 'center',
          gap: spacing.xs,
          flexWrap: 'wrap',
        }}>
        <Text color="textMuted">{t('auth.noAccount')}</Text>
        <Link href="/sign-up" asChild>
          <Button variant="ghost" size="sm" label={t('auth.createAccount')} />
        </Link>
      </View>
    </AuthShell>
  );
}
