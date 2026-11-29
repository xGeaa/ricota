import type { Session } from '@supabase/supabase-js';
import { create } from 'zustand';

import { queryClient } from '@/lib/queryClient';
import { supabase } from '@/lib/supabase';

interface SessionState {
  session: Session | null;
  initialized: boolean;
  /** A password-recovery link was opened; route to the reset screen. */
  recovering: boolean;
  setRecovering: (value: boolean) => void;
}

export const useSession = create<SessionState>((set) => ({
  session: null,
  initialized: false,
  recovering: false,
  setRecovering: (recovering) => set({ recovering }),
}));

let started = false;

/** Restores the persisted session and follows auth changes for the app lifetime. */
export function startSessionListener(): void {
  if (started) return;
  started = true;

  supabase.auth
    .getSession()
    .then(({ data }) => useSession.setState({ session: data.session, initialized: true }))
    .catch(() => useSession.setState({ session: null, initialized: true }));

  supabase.auth.onAuthStateChange((event, session) => {
    const previous = useSession.getState().session;
    useSession.setState({
      session,
      initialized: true,
      ...(event === 'PASSWORD_RECOVERY' ? { recovering: true } : {}),
    });
    if (event === 'SIGNED_OUT' || (previous && session && previous.user.id !== session.user.id)) {
      queryClient.clear();
    }
  });
}

export const useUserId = (): string | null => useSession((s) => s.session?.user.id ?? null);
