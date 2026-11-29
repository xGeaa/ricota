import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { useUserId } from '@/features/auth/session';
import { characterKeys } from '@/features/characters/api';
import { unwrap, unwrapMaybe } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export const campaignKeys = {
  mine: (userId: string) => ['campaigns', 'mine', userId] as const,
  detail: (id: string) => ['campaign', id] as const,
  members: (id: string) => ['campaign-members', id] as const,
  preview: (code: string) => ['campaign-preview', code] as const,
  notes: (id: string) => ['gm-notes', id] as const,
  log: (id: string) => ['event-log', id] as const,
  rolls: (id: string) => ['dice-rolls', id] as const,
};

export function useMyCampaigns() {
  const userId = useUserId();
  return useQuery({
    queryKey: campaignKeys.mine(userId ?? 'anon'),
    enabled: !!userId,
    queryFn: async () =>
      unwrap(
        await supabase
          .from('campaign_members')
          .select(
            'role, character_id, joined_at, campaign:campaigns(id, name, description, invite_code, gm_id, created_at)',
          )
          .eq('user_id', userId ?? '')
          .order('joined_at', { ascending: false }),
      ).flatMap((m) =>
        m.campaign ? [{ role: m.role as 'gm' | 'player', characterId: m.character_id, ...m.campaign }] : [],
      ),
  });
}

export function useCampaign(id: string | undefined) {
  return useQuery({
    queryKey: campaignKeys.detail(id ?? 'none'),
    enabled: !!id,
    queryFn: async () =>
      unwrap(
        await supabase
          .from('campaigns')
          .select('*')
          .eq('id', id ?? '')
          .single(),
      ),
  });
}

export function useCampaignMembers(id: string | undefined) {
  const qc = useQueryClient();
  return useQuery({
    queryKey: campaignKeys.members(id ?? 'none'),
    enabled: !!id,
    queryFn: async () => {
      const rows = unwrap(
        await supabase
          .from('campaign_members')
          .select(
            'user_id, role, character_id, joined_at, profile:profiles(display_name), character:characters(*)',
          )
          .eq('campaign_id', id ?? '')
          .order('joined_at'),
      );
      for (const r of rows)
        if (r.character) qc.setQueryData(characterKeys.detail(r.character.id), r.character);
      return rows;
    },
  });
}

export type CampaignMember = NonNullable<ReturnType<typeof useCampaignMembers>['data']>[number];

export function usePreviewCampaign(code: string, enabled: boolean) {
  return useQuery({
    queryKey: campaignKeys.preview(code),
    enabled,
    staleTime: 0,
    retry: false,
    queryFn: async () => unwrap(await supabase.rpc('preview_campaign', { p_code: code }))[0] ?? null,
  });
}

function useInvalidateCampaigns() {
  const qc = useQueryClient();
  return () => {
    qc.invalidateQueries({ queryKey: ['campaigns'] });
    qc.invalidateQueries({ queryKey: characterKeys.all });
  };
}

export function useCreateCampaign() {
  const invalidate = useInvalidateCampaigns();
  return useMutation({
    mutationFn: async (input: { name: string; description: string }) =>
      unwrap(await supabase.rpc('create_campaign', { p_name: input.name, p_description: input.description })),
    onSuccess: invalidate,
  });
}

export function useJoinCampaign() {
  const invalidate = useInvalidateCampaigns();
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { code: string; characterId: string }) =>
      unwrap(await supabase.rpc('join_campaign', { p_code: input.code, p_character_id: input.characterId })),
    onSuccess: (campaignId) => {
      invalidate();
      qc.invalidateQueries({ queryKey: campaignKeys.members(campaignId) });
    },
  });
}

export function useLeaveCampaign() {
  const invalidate = useInvalidateCampaigns();
  return useMutation({
    mutationFn: async (campaignId: string) => {
      const { error } = await supabase.rpc('leave_campaign', { p_campaign_id: campaignId });
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

export function useRemoveMember(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await supabase.rpc('remove_member', { p_campaign_id: campaignId, p_user_id: userId });
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: campaignKeys.members(campaignId) }),
  });
}

export function useRegenerateInviteCode(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () =>
      unwrap(await supabase.rpc('regenerate_invite_code', { p_campaign_id: campaignId })),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: campaignKeys.detail(campaignId) });
      qc.invalidateQueries({ queryKey: ['campaigns'] });
    },
  });
}

export function useUpdateCampaign(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (patch: { name?: string; description?: string; share_dice_by_default?: boolean }) =>
      unwrap(await supabase.from('campaigns').update(patch).eq('id', campaignId).select('*').single()),
    onSuccess: (row) => {
      qc.setQueryData(campaignKeys.detail(campaignId), row);
      qc.invalidateQueries({ queryKey: ['campaigns'] });
    },
  });
}

export function useDeleteCampaign() {
  const invalidate = useInvalidateCampaigns();
  return useMutation({
    mutationFn: async (campaignId: string) => {
      const { error } = await supabase.from('campaigns').delete().eq('id', campaignId);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });
}

// ---------------------------------------------------------------------------
// GM notes & event log
// ---------------------------------------------------------------------------
export function useGmNotes(campaignId: string, enabled: boolean) {
  return useQuery({
    queryKey: campaignKeys.notes(campaignId),
    enabled,
    queryFn: async () =>
      unwrapMaybe(
        await supabase
          .from('gm_notes')
          .select('body, updated_at')
          .eq('campaign_id', campaignId)
          .maybeSingle(),
      ),
  });
}

export function useSaveGmNotes(campaignId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: string) =>
      unwrap(
        // The notebook row is created together with the campaign (create_campaign RPC).
        await supabase
          .from('gm_notes')
          .update({ body })
          .eq('campaign_id', campaignId)
          .select('body, updated_at')
          .single(),
      ),
    onSuccess: (row) => qc.setQueryData(campaignKeys.notes(campaignId), row),
  });
}

export function useEventLog(campaignId: string, enabled: boolean) {
  return useQuery({
    queryKey: campaignKeys.log(campaignId),
    enabled,
    queryFn: async () =>
      unwrap(
        await supabase
          .from('event_log')
          .select('id, kind, payload, created_at, actor_id, character_id')
          .eq('campaign_id', campaignId)
          .order('created_at', { ascending: false })
          .limit(150),
      ),
  });
}

export type EventLogEntry = NonNullable<ReturnType<typeof useEventLog>['data']>[number];
