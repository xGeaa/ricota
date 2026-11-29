import NetInfo from '@react-native-community/netinfo';
import { focusManager, onlineManager, QueryClient } from '@tanstack/react-query';
import { AppState, Platform } from 'react-native';

import { useConnection } from '@/stores/connection';

import { toAppError } from './errors';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 10 * 60_000,
      retry: (failureCount, error) => failureCount < 3 && toAppError(error).retryable,
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
      refetchOnReconnect: true,
    },
    mutations: {
      retry: (failureCount, error) => failureCount < 1 && toAppError(error).code === 'network',
    },
  },
});

let wired = false;

/** Connects TanStack Query to device connectivity and app focus. */
export function wireQueryManagers(): void {
  if (wired) return;
  wired = true;

  onlineManager.setEventListener((setOnline) =>
    NetInfo.addEventListener((state) => {
      const online = state.isConnected !== false && state.isInternetReachable !== false;
      setOnline(online);
      useConnection.getState().setOnline(online);
    }),
  );

  if (Platform.OS !== 'web') {
    focusManager.setEventListener((handleFocus) => {
      const sub = AppState.addEventListener('change', (status) => handleFocus(status === 'active'));
      return () => sub.remove();
    });
  }
}
