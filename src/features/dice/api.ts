import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { create } from 'zustand';

import { campaignKeys } from '@/features/campaigns/api';
import type { Tables } from '@/lib/database.types';
import { unwrap } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import type { RollResult } from '@/rules/dice';

export type SharedRoll = Tables<'dice_rolls'> & { profile?: { display_name: string } | null };

export interface LocalRoll extends RollResult {
  id: string;
  label: string;
  at: number;
  shared: boolean;
}

/** Recent rolls on this device (kept in memory; shared ones also go to the table). */
export const useLocalRolls = create<{
  rolls: LocalRoll[];
  add: (roll: LocalRoll) => void;
  clear: () => void;
}>((set) => ({
  rolls: [],
  add: (roll) => set((s) => ({ rolls: [roll, ...s.rolls].slice(0, 50) })),
  clear: () => set({ rolls: [] }),
}));

export function useCampaignRolls(campaignId: string | undefined) {
  return useQuery({
    queryKey: campaignKeys.rolls(campaignId ?? 'none'),
    enabled: !!campaignId,
    queryFn: async () =>
      unwrap(
        await supabase
          .from('dice_rolls')
          .select('*, profile:profiles(display_name)')
          .eq('campaign_id', campaignId ?? '')
          .order('created_at', { ascending: false })
          .limit(60),
      ) as SharedRoll[],
  });
}

export function useShareRoll() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      campaignId: string;
      userId: string;
      characterId?: string | null;
      label: string;
      roll: RollResult;
      secret: boolean;
    }) =>
      unwrap(
        await supabase
          .from('dice_rolls')
          .insert({
            campaign_id: input.campaignId,
            user_id: input.userId,
            character_id: input.characterId ?? null,
            label: input.label.slice(0, 80),
            expression: input.roll.expression.slice(0, 80),
            results: input.roll.terms.flatMap((term) =>
              term.kind === 'dice'
                ? term.values.map((value) => ({ sides: term.sides, value, sign: term.sign }))
                : [],
            ),
            total: input.roll.total,
            dc: input.roll.dc,
            degree: input.roll.degree,
            is_secret: input.secret,
          })
          .select('*')
          .single(),
      ),
    onSuccess: (_row, input) => qc.invalidateQueries({ queryKey: campaignKeys.rolls(input.campaignId) }),
  });
}
