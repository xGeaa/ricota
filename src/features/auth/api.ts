import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as Linking from 'expo-linking';

import { unwrap, unwrapAuth } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

import { useUserId } from './session';

export const authKeys = { profile: (id: string) => ['profile', id] as const };

export function useSignIn() {
  return useMutation({
    mutationFn: async ({ email, password }: { email: string; password: string }) =>
      unwrapAuth(await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })),
  });
}

export function useSignUp() {
  return useMutation({
    mutationFn: async (input: {
      email: string;
      password: string;
      displayName: string;
      locale: 'es' | 'en';
    }) =>
      unwrapAuth(
        await supabase.auth.signUp({
          email: input.email.trim().toLowerCase(),
          password: input.password,
          options: {
            data: { display_name: input.displayName.trim(), locale: input.locale },
            emailRedirectTo: Linking.createURL('/'),
          },
        }),
      ),
  });
}

export function useRequestPasswordReset() {
  return useMutation({
    mutationFn: async (email: string) =>
      unwrapAuth(
        await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
          redirectTo: Linking.createURL('/reset-password'),
        }),
      ),
  });
}

export function useUpdatePassword() {
  return useMutation({
    mutationFn: async (password: string) => unwrapAuth(await supabase.auth.updateUser({ password })),
  });
}

export function useSignOut() {
  return useMutation({
    mutationFn: async () => {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    },
  });
}

export function useProfile() {
  const userId = useUserId();
  return useQuery({
    queryKey: authKeys.profile(userId ?? 'anon'),
    enabled: !!userId,
    queryFn: async () =>
      unwrap(
        await supabase
          .from('profiles')
          .select('id, display_name, locale')
          .eq('id', userId ?? '')
          .single(),
      ),
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  const userId = useUserId();
  return useMutation({
    mutationFn: async (patch: { display_name?: string; locale?: 'es' | 'en' }) =>
      unwrap(
        await supabase
          .from('profiles')
          .update(patch)
          .eq('id', userId ?? '')
          .select('id, display_name, locale')
          .single(),
      ),
    onSuccess: (profile) => qc.setQueryData(authKeys.profile(profile.id), profile),
  });
}
