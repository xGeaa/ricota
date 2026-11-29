import { useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';

import { useUserId } from '@/features/auth/session';
import type { Json, TablesInsert, TablesUpdate } from '@/lib/database.types';
import { toAppError, unwrap } from '@/lib/errors';
import { haptic } from '@/lib/haptics';
import { supabase } from '@/lib/supabase';
import type { CharacterRow } from '@/rules/character';
import { predictAdjustHp, predictSetHp } from '@/rules/hp';
import { toast } from '@/stores/feedback';

export const characterKeys = {
  all: ['characters'] as const,
  mine: (userId: string) => ['characters', 'mine', userId] as const,
  detail: (id: string) => ['character', id] as const,
  seats: (userId: string) => ['characters', 'seats', userId] as const,
};

/** Columns a client may write directly (mirrors the column GRANTs in SQL). */
export type CharacterPatch = Pick<
  TablesUpdate<'characters'>,
  | 'name'
  | 'level'
  | 'experience'
  | 'ancestry_id'
  | 'heritage_id'
  | 'background_id'
  | 'class_id'
  | 'key_ability'
  | 'ability_boosts'
  | 'skill_ranks'
  | 'lores'
  | 'rank_overrides'
  | 'hp_max_bonus'
  | 'focus_max'
  | 'shield_raised'
  | 'spell_slots_used'
  | 'spells'
  | 'currency'
  | 'inventory'
  | 'feats'
  | 'actions'
  | 'details'
  | 'notes'
>;

const PATCH_KEYS: readonly (keyof CharacterPatch)[] = [
  'name',
  'level',
  'experience',
  'ancestry_id',
  'heritage_id',
  'background_id',
  'class_id',
  'key_ability',
  'ability_boosts',
  'skill_ranks',
  'lores',
  'rank_overrides',
  'hp_max_bonus',
  'focus_max',
  'shield_raised',
  'spell_slots_used',
  'spells',
  'currency',
  'inventory',
  'feats',
  'actions',
  'details',
  'notes',
];

/** Strips anything not in the whitelist (defence in depth on top of GRANTs). */
export function sanitizePatch(patch: Record<string, unknown>): CharacterPatch {
  const clean: Record<string, unknown> = {};
  for (const key of PATCH_KEYS) if (key in patch) clean[key] = patch[key];
  return clean as CharacterPatch;
}

export const toJson = <T>(value: T): Json => value as unknown as Json;

// ---------------------------------------------------------------------------
// Cache helpers shared with realtime
// ---------------------------------------------------------------------------
const mutationKey = (id: string) => ['character-mutation', id] as const;

export function isCharacterMutating(qc: QueryClient, id: string): boolean {
  return qc.isMutating({ mutationKey: mutationKey(id) }) > 0;
}

/** Writes a server row into every cache that holds that character. */
export function putCharacter(qc: QueryClient, row: CharacterRow): void {
  qc.setQueryData(characterKeys.detail(row.id), row);
  qc.setQueriesData<CharacterRow[]>({ queryKey: characterKeys.all }, (list) =>
    Array.isArray(list) ? list.map((c) => (c.id === row.id ? row : c)) : list,
  );
  qc.setQueriesData<{ character: CharacterRow | null }[]>({ queryKey: ['campaign-members'] }, (list) =>
    Array.isArray(list) ? list.map((m) => (m.character?.id === row.id ? { ...m, character: row } : m)) : list,
  );
}

function patchCharacterCaches(
  qc: QueryClient,
  id: string,
  update: (row: CharacterRow) => CharacterRow,
): CharacterRow | undefined {
  const current = qc.getQueryData<CharacterRow>(characterKeys.detail(id));
  if (!current) return undefined;
  const next = update(current);
  putCharacter(qc, next);
  return current;
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------
export function useMyCharacters() {
  const userId = useUserId();
  const qc = useQueryClient();
  return useQuery({
    queryKey: characterKeys.mine(userId ?? 'anon'),
    enabled: !!userId,
    queryFn: async () => {
      const rows = unwrap(
        await supabase
          .from('characters')
          .select('*')
          .eq('owner_id', userId ?? '')
          .order('updated_at', { ascending: false }),
      );
      rows.forEach((row) => qc.setQueryData(characterKeys.detail(row.id), row));
      return rows;
    },
  });
}

/** Where each of my characters is seated: character_id → campaign. */
export function useMySeats() {
  const userId = useUserId();
  return useQuery({
    queryKey: characterKeys.seats(userId ?? 'anon'),
    enabled: !!userId,
    queryFn: async () => {
      const rows = unwrap(
        await supabase
          .from('campaign_members')
          .select('character_id, campaign_id, campaigns(name)')
          .eq('user_id', userId ?? '')
          .not('character_id', 'is', null),
      );
      const seats: Record<string, { campaignId: string; campaignName: string }> = {};
      for (const r of rows) {
        if (r.character_id)
          seats[r.character_id] = { campaignId: r.campaign_id, campaignName: r.campaigns?.name ?? '' };
      }
      return seats;
    },
  });
}

export function useCharacter(id: string | undefined) {
  return useQuery({
    queryKey: characterKeys.detail(id ?? 'none'),
    enabled: !!id,
    queryFn: async () =>
      unwrap(
        await supabase
          .from('characters')
          .select('*')
          .eq('id', id ?? '')
          .single(),
      ),
  });
}

// ---------------------------------------------------------------------------
// Mutations
// ---------------------------------------------------------------------------
export type NewCharacter = Omit<TablesInsert<'characters'>, 'id' | 'owner_id' | 'created_at' | 'updated_at'>;

export function useCreateCharacter() {
  const qc = useQueryClient();
  const userId = useUserId();
  return useMutation({
    mutationFn: async (input: NewCharacter) =>
      unwrap(
        await supabase
          .from('characters')
          .insert({ ...input, owner_id: userId ?? '' })
          .select('*')
          .single(),
      ),
    onSuccess: (row) => {
      qc.setQueryData(characterKeys.detail(row.id), row);
      qc.invalidateQueries({ queryKey: characterKeys.all });
    },
  });
}

function useOptimisticError() {
  const { t } = useTranslation();
  return (error: unknown) => {
    haptic('error');
    toast(t('errors.saveFailed'), { tone: 'danger', description: t(toAppError(error).key) });
  };
}

/**
 * Last-write-wins per column: only the columns in the patch are sent, so two
 * people editing different parts of a sheet never overwrite each other.
 */
export function useUpdateCharacter(id: string) {
  const qc = useQueryClient();
  const onError = useOptimisticError();
  return useMutation({
    mutationKey: mutationKey(id),
    mutationFn: async (patch: CharacterPatch) =>
      unwrap(
        await supabase.from('characters').update(sanitizePatch(patch)).eq('id', id).select('*').single(),
      ),
    onMutate: async (patch) => {
      await qc.cancelQueries({ queryKey: characterKeys.detail(id) });
      const previous = patchCharacterCaches(
        qc,
        id,
        (row) => ({ ...row, ...sanitizePatch(patch) }) as CharacterRow,
      );
      return { previous };
    },
    onError: (error, _patch, context) => {
      if (context?.previous && qc.isMutating({ mutationKey: mutationKey(id) }) <= 1)
        putCharacter(qc, context.previous);
      else qc.invalidateQueries({ queryKey: characterKeys.detail(id) });
      onError(error);
    },
    onSuccess: (row) => {
      if (qc.isMutating({ mutationKey: mutationKey(id) }) <= 1) putCharacter(qc, row);
    },
  });
}

type StateOp =
  | { op: 'adjustHp'; delta: number; maxHp?: number }
  | { op: 'setHp'; current: number; temp?: number; maxHp?: number }
  | { op: 'setCondition'; condition: string; value?: number | null; duration?: number | null }
  | { op: 'removeCondition'; condition: string }
  | { op: 'setResources'; dying?: number; wounded?: number; heroPoints?: number; focusPoints?: number };

function predict(row: CharacterRow, op: StateOp): CharacterRow {
  switch (op.op) {
    case 'adjustHp':
      return predictAdjustHp(row, op.delta, op.maxHp);
    case 'setHp':
      return predictSetHp(row, op.current, op.temp, op.maxHp);
    case 'setCondition': {
      const list = Array.isArray(row.conditions) ? (row.conditions as { id: string }[]) : [];
      const entry: Record<string, unknown> = { id: op.condition };
      if (op.value) entry.value = op.value;
      if (op.duration) entry.duration = op.duration;
      return { ...row, conditions: toJson([...list.filter((c) => c.id !== op.condition), entry]) };
    }
    case 'removeCondition': {
      const list = Array.isArray(row.conditions) ? (row.conditions as { id: string }[]) : [];
      return { ...row, conditions: toJson(list.filter((c) => c.id !== op.condition)) };
    }
    case 'setResources':
      return {
        ...row,
        dying: op.dying ?? row.dying,
        wounded: op.wounded ?? row.wounded,
        hero_points: op.heroPoints ?? row.hero_points,
        focus_points: Math.min(op.focusPoints ?? row.focus_points, row.focus_max),
      };
  }
}

async function runStateOp(id: string, op: StateOp): Promise<CharacterRow> {
  switch (op.op) {
    case 'adjustHp':
      return unwrap(
        await supabase.rpc('adjust_hp', { p_character_id: id, p_delta: op.delta, p_max_hp: op.maxHp }),
      );
    case 'setHp':
      return unwrap(
        await supabase.rpc('set_hp', {
          p_character_id: id,
          p_current: op.current,
          p_temp: op.temp,
          p_max_hp: op.maxHp,
        }),
      );
    case 'setCondition':
      return unwrap(
        await supabase.rpc('set_condition', {
          p_character_id: id,
          p_condition_id: op.condition,
          p_value: op.value ?? undefined,
          p_duration: op.duration ?? undefined,
        }),
      );
    case 'removeCondition':
      return unwrap(
        await supabase.rpc('remove_condition', { p_character_id: id, p_condition_id: op.condition }),
      );
    case 'setResources':
      return unwrap(
        await supabase.rpc('set_resources', {
          p_character_id: id,
          p_dying: op.dying,
          p_wounded: op.wounded,
          p_hero_points: op.heroPoints,
          p_focus_points: op.focusPoints,
        }),
      );
  }
}

/**
 * Live combat state (HP, conditions, resources) through the atomic RPCs.
 * Works for the owner and for the GM of the character's table.
 */
export function useCharacterState(id: string) {
  const qc = useQueryClient();
  const onError = useOptimisticError();
  return useMutation({
    mutationKey: mutationKey(id),
    mutationFn: (op: StateOp) => runStateOp(id, op),
    onMutate: async (op) => {
      await qc.cancelQueries({ queryKey: characterKeys.detail(id) });
      const previous = patchCharacterCaches(qc, id, (row) => predict(row, op));
      return { previous };
    },
    onError: (error, _op, context) => {
      if (context?.previous && qc.isMutating({ mutationKey: mutationKey(id) }) <= 1)
        putCharacter(qc, context.previous);
      else qc.invalidateQueries({ queryKey: characterKeys.detail(id) });
      onError(error);
    },
    onSuccess: (row) => {
      if (qc.isMutating({ mutationKey: mutationKey(id) }) <= 1) putCharacter(qc, row);
    },
  });
}

export function useDeleteCharacter() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('characters').delete().eq('id', id);
      if (error) throw error;
      return id;
    },
    onSuccess: (id) => {
      qc.removeQueries({ queryKey: characterKeys.detail(id) });
      qc.invalidateQueries({ queryKey: characterKeys.all });
      qc.invalidateQueries({ queryKey: ['campaign-members'] });
    },
  });
}
