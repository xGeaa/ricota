import { create } from 'zustand';

/** Increments per entity whenever a realtime change arrives, to drive highlight animations. */
export const useFlashes = create<{ counters: Record<string, number>; bump: (id: string) => void }>((set) => ({
  counters: {},
  bump: (id) => set((s) => ({ counters: { ...s.counters, [id]: (s.counters[id] ?? 0) + 1 } })),
}));

export const useFlashKey = (id: string | undefined): number | null =>
  useFlashes((s) => (id ? (s.counters[id] ?? null) : null));
