import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import type { Tables } from '@/lib/database.types';
import { toAppError, unwrap, unwrapMaybe } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { supabase } from '@/lib/supabase';
import { conditionEntrySchema, parseArray } from '@/rules/schemas';
import { toast } from '@/stores/feedback';

export type Encounter = Tables<'encounters'>;
export type Combatant = Tables<'combatants'>;
export type NpcSecret = Tables<'npc_secrets'>;

export const combatKeys = {
  active: (campaignId: string) => ['encounter', 'active', campaignId] as const,
  combatants: (encounterId: string) => ['combatants', encounterId] as const,
  secrets: (encounterId: string) => ['npc-secrets', encounterId] as const,
};

export function useActiveEncounter(campaignId: string) {
  return useQuery({
    queryKey: combatKeys.active(campaignId),
    queryFn: async () =>
      unwrapMaybe(
        await supabase
          .from('encounters')
          .select('*')
          .eq('campaign_id', campaignId)
          .eq('status', 'active')
          .maybeSingle(),
      ),
  });
}

export function useCombatants(encounterId: string | undefined) {
  return useQuery({
    queryKey: combatKeys.combatants(encounterId ?? 'none'),
    enabled: !!encounterId,
    queryFn: async () =>
      unwrap(
        await supabase
          .from('combatants')
          .select('*')
          .eq('encounter_id', encounterId ?? '')
          .order('position'),
      ),
  });
}

/** GM only (RLS returns nothing to players). */
export function useNpcSecrets(encounterId: string | undefined, combatantIds: string[], enabled: boolean) {
  return useQuery({
    queryKey: combatKeys.secrets(encounterId ?? 'none'),
    enabled: enabled && !!encounterId,
    queryFn: async () => {
      if (combatantIds.length === 0) return {} as Record<string, NpcSecret>;
      const rows = unwrap(await supabase.from('npc_secrets').select('*').in('combatant_id', combatantIds));
      return Object.fromEntries(rows.map((r) => [r.combatant_id, r])) as Record<string, NpcSecret>;
    },
  });
}

export const npcConditions = (secret: NpcSecret | undefined) =>
  parseArray(conditionEntrySchema, secret?.conditions);

function useCombatMutation<TInput, TResult>(
  campaignId: string,
  encounterId: string | undefined,
  fn: (input: TInput) => Promise<TResult>,
) {
  const qc = useQueryClient();
  const { t } = useTranslation();
  return useMutation({
    mutationFn: fn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: combatKeys.active(campaignId) });
      if (encounterId) {
        qc.invalidateQueries({ queryKey: combatKeys.combatants(encounterId) });
        qc.invalidateQueries({ queryKey: combatKeys.secrets(encounterId) });
      }
    },
    onError: (error) => {
      haptic('error');
      toast(t(toAppError(error).key), { tone: 'danger' });
    },
  });
}

const rpcVoid = async (result: PromiseLike<{ error: unknown }>) => {
  const { error } = await result;
  if (error) throw error;
};

/** Every encounter/initiative operation, checked on the server (GM or owner). */
export function useCombatActions(campaignId: string, encounterId: string | undefined) {
  const id = encounterId ?? '';
  return {
    start: useCombatMutation(campaignId, encounterId, async (name: string) =>
      unwrap(await supabase.rpc('start_encounter', { p_campaign_id: campaignId, p_name: name })),
    ),
    end: useCombatMutation(campaignId, encounterId, () =>
      rpcVoid(supabase.rpc('end_encounter', { p_encounter_id: id })),
    ),
    addAllPcs: useCombatMutation(campaignId, encounterId, async () =>
      unwrap(await supabase.rpc('add_all_pcs', { p_encounter_id: id })),
    ),
    addPc: useCombatMutation(
      campaignId,
      encounterId,
      async (input: { characterId: string; initiative?: number }) =>
        unwrap(
          await supabase.rpc('add_pc_combatant', {
            p_encounter_id: id,
            p_character_id: input.characterId,
            p_initiative: input.initiative,
          }),
        ),
    ),
    addNpc: useCombatMutation(
      campaignId,
      encounterId,
      async (input: {
        name: string;
        hpMax: number;
        ac: number;
        initiative?: number;
        notes: string;
        visible: boolean;
        showStatus: boolean;
      }) =>
        unwrap(
          await supabase.rpc('add_npc_combatant', {
            p_encounter_id: id,
            p_name: input.name,
            p_hp_max: input.hpMax,
            p_ac: input.ac,
            p_initiative: input.initiative,
            p_notes: input.notes,
            p_visible: input.visible,
            p_show_status: input.showStatus,
          }),
        ),
    ),
    setInitiative: useCombatMutation(
      campaignId,
      encounterId,
      (input: { combatantId: string; initiative: number }) =>
        rpcVoid(
          supabase.rpc('set_initiative', {
            p_combatant_id: input.combatantId,
            p_initiative: input.initiative,
          }),
        ),
    ),
    reorder: useCombatMutation(campaignId, encounterId, (ids: string[]) =>
      rpcVoid(supabase.rpc('reorder_combatants', { p_encounter_id: id, p_ids: ids })),
    ),
    begin: useCombatMutation(campaignId, encounterId, async () =>
      unwrap(await supabase.rpc('begin_combat', { p_encounter_id: id })),
    ),
    next: useCombatMutation(campaignId, encounterId, async () =>
      unwrap(await supabase.rpc('next_turn', { p_encounter_id: id })),
    ),
    /** The player whose character is acting ends their own turn. */
    endMyTurn: useCombatMutation(campaignId, encounterId, async () =>
      unwrap(await supabase.rpc('end_my_turn', { p_encounter_id: id })),
    ),
    setCurrent: useCombatMutation(campaignId, encounterId, async (combatantId: string) =>
      unwrap(
        await supabase.rpc('set_current_combatant', { p_encounter_id: id, p_combatant_id: combatantId }),
      ),
    ),
    delay: useCombatMutation(campaignId, encounterId, (combatantId: string) =>
      rpcVoid(supabase.rpc('delay_combatant', { p_combatant_id: combatantId })),
    ),
    resume: useCombatMutation(campaignId, encounterId, (combatantId: string) =>
      rpcVoid(supabase.rpc('resume_combatant', { p_combatant_id: combatantId })),
    ),
    remove: useCombatMutation(campaignId, encounterId, (combatantId: string) =>
      rpcVoid(supabase.rpc('remove_combatant', { p_combatant_id: combatantId })),
    ),
    updateNpc: useCombatMutation(
      campaignId,
      encounterId,
      (input: {
        combatantId: string;
        name?: string;
        hpMax?: number;
        ac?: number;
        notes?: string;
        visible?: boolean;
        showStatus?: boolean;
      }) =>
        rpcVoid(
          supabase.rpc('update_npc', {
            p_combatant_id: input.combatantId,
            p_name: input.name,
            p_hp_max: input.hpMax,
            p_ac: input.ac,
            p_notes: input.notes,
            p_visible: input.visible,
            p_show_status: input.showStatus,
          }),
        ),
    ),
    adjustNpcHp: useCombatMutation(
      campaignId,
      encounterId,
      async (input: { combatantId: string; delta: number }) =>
        unwrap(
          await supabase.rpc('adjust_npc_hp', { p_combatant_id: input.combatantId, p_delta: input.delta }),
        ),
    ),
    setNpcCondition: useCombatMutation(
      campaignId,
      encounterId,
      async (input: { combatantId: string; condition: string; value?: number; duration?: number }) =>
        unwrap(
          await supabase.rpc('set_npc_condition', {
            p_combatant_id: input.combatantId,
            p_condition_id: input.condition,
            p_value: input.value,
            p_duration: input.duration,
          }),
        ),
    ),
    removeNpcCondition: useCombatMutation(
      campaignId,
      encounterId,
      async (input: { combatantId: string; condition: string }) =>
        unwrap(
          await supabase.rpc('remove_npc_condition', {
            p_combatant_id: input.combatantId,
            p_condition_id: input.condition,
          }),
        ),
    ),
  };
}

export type CombatActions = ReturnType<typeof useCombatActions>;
