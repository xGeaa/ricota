import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AuthShell, FormError } from '@/components/app/AuthShell';
import { Button, Card, EmptyState, TextField } from '@/components/ui';
import { useRequestPasswordReset } from '@/features/auth/api';
import { toAppError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { fieldError } from '@/lib/validation';
import { emailSchema } from '@/rules/schemas';

export default function ForgotPassword() {
  const { t } = useTranslation();
  const router = useRouter();
  const reset = useRequestPasswordReset();
  const [email, setEmail] = useState('');
  const [touched, setTouched] = useState(false);
  const error = touched ? fieldError(emailSchema, email.trim(), t) : null;

  const submit = () => {
    setTouched(true);
    if (fieldError(emailSchema, email.trim(), t)) return;
    reset.mutate(email, { onSuccess: () => haptic('success') });
  };

  if (reset.isSuccess) {
    return (
      <AuthShell title={t('auth.forgotTitle')}>
        <Card>
          <EmptyState
            icon="email-check-outline"
            title={t('auth.resetSentTitle')}
            message={t('auth.resetSentMessage', { email: email.trim() })}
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
    <AuthShell title={t('auth.forgotTitle')} subtitle={t('auth.forgotSubtitle')}>
      <TextField
        label={t('auth.email')}
        icon="email-outline"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoComplete="email"
        keyboardType="email-address"
        returnKeyType="send"
        onSubmitEditing={submit}
        error={error}
      />
      <FormError message={reset.error ? t(toAppError(reset.error).key) : null} />
      <Button
        label={t('auth.sendResetLink')}
        icon="send-outline"
        size="lg"
        fullWidth
        loading={reset.isPending}
        onPress={submit}
      />
      <Button variant="ghost" label={t('auth.backToSignIn')} onPress={() => router.back()} />
    </AuthShell>
  );
}
