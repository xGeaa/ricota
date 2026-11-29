import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { AuthShell, FormError } from '@/components/app/AuthShell';
import { Button, Card, EmptyState, SkeletonCard, TextField } from '@/components/ui';
import { useUpdatePassword } from '@/features/auth/api';
import { useSession } from '@/features/auth/session';
import { toAppError } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { supabase } from '@/lib/supabase';
import { fieldError } from '@/lib/validation';
import { passwordSchema } from '@/rules/schemas';
import { toast } from '@/stores/feedback';

type LinkState = 'checking' | 'ready' | 'invalid';

/** Target of the password-recovery email link (ricota://reset-password?code=…). */
export default function ResetPassword() {
  const { t } = useTranslation();
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string; error_description?: string }>();
  const session = useSession((s) => s.session);
  const setRecovering = useSession((s) => s.setRecovering);
  const update = useUpdatePassword();
  const [state, setState] = useState<LinkState>('checking');
  const [password, setPassword] = useState('');
  const [touched, setTouched] = useState(false);
  const error = touched ? fieldError(passwordSchema, password, t) : null;

  const handledLink = useRef<string | null>(null);
  const mounted = useRef(true);
  const sessionRef = useRef(session);

  useEffect(() => {
    sessionRef.current = session;
  }, [session]);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    // The recovery code is single-use: handle each link exactly once.
    const linkKey = params.code ?? params.error_description ?? 'no-code';
    if (handledLink.current === linkKey) return;
    handledLink.current = linkKey;
    setRecovering(true);
    const settle = (next: LinkState) => mounted.current && setState(next);
    const resolve = async () => {
      if (params.error_description) return settle('invalid');
      if (params.code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(params.code);
        // On web the client may already have exchanged the code itself.
        return settle(!exchangeError || sessionRef.current ? 'ready' : 'invalid');
      }
      settle(sessionRef.current ? 'ready' : 'invalid');
    };
    resolve().catch(() => settle('invalid'));
  }, [params.code, params.error_description, setRecovering]);

  const finish = () => {
    setRecovering(false);
    router.replace('/');
  };

  const submit = () => {
    setTouched(true);
    if (fieldError(passwordSchema, password, t)) return;
    update.mutate(password, {
      onSuccess: () => {
        haptic('success');
        toast(t('auth.passwordUpdated'), { tone: 'success' });
        finish();
      },
    });
  };

  if (state === 'checking') {
    return (
      <AuthShell title={t('auth.resetTitle')}>
        <SkeletonCard />
      </AuthShell>
    );
  }

  if (state === 'invalid') {
    return (
      <AuthShell title={t('auth.resetTitle')}>
        <Card>
          <EmptyState
            tone="danger"
            icon="link-variant-off"
            title={t('errors.resetLinkExpired')}
            message={t('auth.resetInvalidMessage')}
            action={{
              label: t('auth.sendResetLink'),
              icon: 'send-outline',
              onPress: () => {
                setRecovering(false);
                router.replace('/forgot-password');
              },
            }}
          />
        </Card>
      </AuthShell>
    );
  }

  return (
    <AuthShell title={t('auth.resetTitle')} subtitle={t('auth.resetSubtitle')}>
      <TextField
        label={t('auth.newPassword')}
        icon="lock-reset"
        value={password}
        onChangeText={setPassword}
        secure
        autoComplete="new-password"
        textContentType="newPassword"
        returnKeyType="done"
        onSubmitEditing={submit}
        hint={t('auth.passwordHint')}
        error={error}
      />
      <FormError message={update.error ? t(toAppError(update.error).key) : null} />
      <Button
        label={t('auth.savePassword')}
        icon="content-save-outline"
        size="lg"
        fullWidth
        loading={update.isPending}
        onPress={submit}
      />
      <Button variant="ghost" label={t('common.cancel')} onPress={finish} />
    </AuthShell>
  );
}
