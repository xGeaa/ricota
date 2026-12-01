import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { CompendiumKind } from '@/features/compendium/types';
import { storage } from '@/lib/storage';

export interface Favorite {
  kind: CompendiumKind;
  id: string;
  name: string;
}

interface FavoritesState {
  items: Favorite[];
  toggle: (fav: Favorite) => void;
}

/** Compendium bookmarks, kept on this device. */
export const useFavorites = create<FavoritesState>()(
  persist(
    (set) => ({
      items: [],
      toggle: (fav) =>
        set((s) => ({
          items: s.items.some((f) => f.kind === fav.kind && f.id === fav.id)
            ? s.items.filter((f) => !(f.kind === fav.kind && f.id === fav.id))
            : [fav, ...s.items].slice(0, 300),
        })),
    }),
    { name: 'ricota.favorites', version: 1, storage: createJSONStorage(() => storage) },
  ),
);

export const useIsFavorite = (kind: CompendiumKind, id: string) =>
  useFavorites((s) => s.items.some((f) => f.kind === kind && f.id === id));
