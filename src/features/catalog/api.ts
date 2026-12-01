import { useQuery } from '@tanstack/react-query';

import { loadEquipment, loadFeats } from '@/rules/data/catalog';

/** Feat catalogue, loaded once on demand and kept for the session. */
export const useFeatCatalog = () =>
  useQuery({ queryKey: ['catalog', 'feats'], queryFn: loadFeats, staleTime: Infinity, gcTime: Infinity });

/** Equipment catalogue, loaded once on demand and kept for the session. */
export const useEquipmentCatalog = () =>
  useQuery({
    queryKey: ['catalog', 'equipment'],
    queryFn: loadEquipment,
    staleTime: Infinity,
    gcTime: Infinity,
  });
