/** GM loot: items and coins handed to a seated character (give_loot RPC). */
import { useMutation, useQueryClient } from '@tanstack/react-query';

import type { Json } from '@/lib/database.types';
import { unwrap } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import type { Currency, InventoryItem } from '@/rules/schemas';

import { characterKeys } from '../characters/api';

import { campaignKeys } from './api';

export interface LootInput {
  campaignId: string;
  characterId: string;
  items: InventoryItem[];
  currency: Partial<Currency>;
}

export function useGiveLoot() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ campaignId, characterId, items, currency }: LootInput) =>
      unwrap(
        await supabase.rpc('give_loot', {
          p_campaign_id: campaignId,
          p_character_id: characterId,
          p_items: items as unknown as Json,
          p_currency: currency as unknown as Json,
        }),
      ),
    onSuccess: (_data, { campaignId, characterId }) => {
      void qc.invalidateQueries({ queryKey: campaignKeys.members(campaignId) });
      void qc.invalidateQueries({ queryKey: characterKeys.detail(characterId) });
      void qc.invalidateQueries({ queryKey: campaignKeys.log(campaignId) });
    },
  });
}
