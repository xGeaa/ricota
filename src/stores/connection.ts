import { create } from 'zustand';

export type RealtimeStatus = 'idle' | 'connecting' | 'live' | 'reconnecting' | 'offline';

interface ConnectionState {
  /** Device has network connectivity (NetInfo). */
  online: boolean;
  /** Status per realtime channel name. */
  channels: Record<string, RealtimeStatus>;
  setOnline: (online: boolean) => void;
  setChannel: (name: string, status: RealtimeStatus | null) => void;
}

export const useConnection = create<ConnectionState>((set) => ({
  online: true,
  channels: {},
  setOnline: (online) => set({ online }),
  setChannel: (name, status) =>
    set((s) => {
      const channels = { ...s.channels };
      if (status === null) delete channels[name];
      else channels[name] = status;
      return { channels };
    }),
}));

/** Worst status across active channels, for the global indicator. */
export function aggregateStatus(online: boolean, channels: Record<string, RealtimeStatus>): RealtimeStatus {
  if (!online) return 'offline';
  const values = Object.values(channels);
  if (values.length === 0) return 'idle';
  if (values.includes('reconnecting') || values.includes('offline')) return 'reconnecting';
  if (values.includes('connecting')) return 'connecting';
  return 'live';
}
