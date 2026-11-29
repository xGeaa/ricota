import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AuthShell, FormError } from '@/components/app/AuthShell';
import { Button, Card, EmptyState, TextField } from '@/components/ui';
import type { TextInputRef } from '@/components/ui/TextField';
import { useSignUp } from '@/features/auth/api';
import { resolveLanguage } from '@/i18n';
import { toAppError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { fieldError } from '@/lib/validation';
import { displayNameSchema, emailSchema, passwordSchema } from '@/rules/schemas';
import { useSettings } from '@/stores/settings';

export default function SignUp() {
  const { t } = useTranslation();
  const router = useRouter();
  const signUp = useSignUp();
  const language = useSettings((s) => s.language);
  const emailRef = useRef<TextInputRef>(null);
  const passwordRef = useRef<TextInputRef>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const [needsConfirmation, setNeedsConfirmation] = useState(false);

  const errors = {
    name: fieldError(displayNameSchema, name, t),
    email: fieldError(emailSchema, email.trim(), t),
    password: fieldError(passwordSchema, password, t),
  };

  const submit = () => {
    setTouched(true);
    if (errors.name || errors.email || errors.password) {
      haptic('error');
      return;
    }
    signUp.mutate(
      { email, password, displayName: name, locale: resolveLanguage(language) },
      {
        onSuccess: (data) => {
          haptic('success');
          if (!data.session) setNeedsConfirmation(true);
          else router.replace('/');
        },
        onError: () => haptic('error'),
      },
    );
  };

  if (needsConfirmation) {
    return (
      <AuthShell title={t('auth.checkInboxTitle')}>
        <Card>
          <EmptyState
            icon="email-fast-outline"
            title={t('auth.checkInboxTitle')}
            message={t('auth.checkInboxMessage', { email: email.trim() })}
            action={{
              label: t('auth.backToSignIn'),
              icon: 'arrow-left',
              onPress: () => router.replace('/sign-in'),
            }}
          />
        </Card>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t('auth.signUpTitle')} subtitle={t('auth.signUpSubtitle')}>
      <TextField
        label={t('auth.displayName')}
        icon="account-outline"
        value={name}
        onChangeText={setName}
        autoComplete="nickname"
        returnKeyType="next"
        onSubmitEditing={() => emailRef.current?.focus()}
        hint={t('auth.displayNameHint')}
        error={touched ? errors.name : null}
        maxLength={40}
      />
      <TextField
        ref={emailRef}
        label={t('auth.email')}
        icon="email-outline"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        returnKeyType="next"
        onSubmitEditing={() => passwordRef.current?.focus()}
        error={touched ? errors.email : null}
      />
      <TextField
        ref={passwordRef}
        label={t('auth.password')}
        icon="lock-outline"
        value={password}
        onChangeText={setPassword}
        secure
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="go"
        onSubmitEditing={submit}
        hint={t('auth.passwordHint')}
        error={touched ? errors.password : null}
      />
      <FormError message={signUp.error ? t(toAppError(signUp.error).key) : null} />
      <Button
        label={t('auth.createAccount')}
        icon="account-plus-outline"
        size="lg"
        fullWidth
        loading={signUp.isPending}
        onPress={submit}
      />
      <Button variant="ghost" label={t('auth.haveAccount')} onPress={() => router.back()} />
    </AuthShell>
  );
}
