import type { RealtimeChannel } from '@supabase/supabase-js';
import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { supabase } from '@/lib/supabase';
import { useConnection, type RealtimeStatus } from '@/stores/connection';

interface Options {
  /** Unique channel name, e.g. "campaign:<id>". */
  name: string;
  enabled: boolean;
  /** Attach postgres_changes listeners. Must not call subscribe(). */
  configure: (channel: RealtimeChannel) => RealtimeChannel;
  /** Refetch whatever this channel keeps fresh (foreground, reconnect). */
  reconcile: () => void;
  /** Change to rebuild the channel (e.g. new filter values). */
  deps: readonly unknown[];
}

/**
 * Supabase Realtime channel with status reporting, automatic resubscription
 * and reconciliation when the app returns to the foreground or the network
 * comes back. No polling: queries are only refetched on those events.
 */
export function useRealtimeChannel({ name, enabled, configure, reconcile, deps }: Options): RealtimeStatus {
  const setChannel = useConnection((s) => s.setChannel);
  const online = useConnection((s) => s.online);
  const [status, setStatus] = useState<RealtimeStatus>('idle');
  const [nonce, setNonce] = useState(0);
  const configureRef = useRef(configure);
  const reconcileRef = useRef(reconcile);
  const statusRef = useRef<RealtimeStatus>('idle');

  useEffect(() => {
    configureRef.current = configure;
    reconcileRef.current = reconcile;
  }, [configure, reconcile]);

  const depsKey = JSON.stringify(deps);

  useEffect(() => {
    if (!enabled) return;
    const update = (next: RealtimeStatus) => {
      statusRef.current = next;
      setStatus(next);
      setChannel(name, next);
    };
    update('connecting');
    let wasLive = false;
    const channel = configureRef.current(supabase.channel(`${name}:${nonce}`));
    channel.subscribe((state) => {
      if (state === 'SUBSCRIBED') {
        // Catch up on anything missed while the socket was down.
        if (wasLive || nonce > 0) reconcileRef.current();
        wasLive = true;
        update('live');
      } else if (state === 'CHANNEL_ERROR' || state === 'TIMED_OUT') {
        update('reconnecting');
      } else if (state === 'CLOSED') {
        update('offline');
      }
    });
    return () => {
      supabase.removeChannel(channel).catch(() => undefined);
      setChannel(name, null);
    };
  }, [enabled, name, nonce, setChannel, depsKey]);

  // Foreground: always reconcile; rebuild the channel if it is not healthy.
  useEffect(() => {
    if (!enabled) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      reconcileRef.current();
      if (statusRef.current !== 'live') setNonce((n) => n + 1);
    });
    return () => sub.remove();
  }, [enabled]);

  // Network came back: reconcile and rebuild.
  const wasOnline = useRef(online);
  useEffect(() => {
    if (enabled && online && !wasOnline.current) {
      reconcileRef.current();
      setNonce((n) => n + 1);
    }
    wasOnline.current = online;
  }, [online, enabled]);

  return status;
}
