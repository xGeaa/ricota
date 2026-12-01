/**
 * Turns a compendium entry into a change to a character sheet: a feat in the
 * feat list, a spell in the repertoire or an item in the inventory.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { putCharacter, sanitizePatch, toJson, type CharacterPatch } from '@/features/characters/api';
import { unwrap } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { newEntryId, parseCharacter, type CharacterRow } from '@/rules/character';
import { equipmentFromRows, inventoryFromCatalog, type EquipmentKind } from '@/rules/data/catalog';
import type { Feat, Spell } from '@/rules/schemas';

import type { CompendiumKind, FeatRow, ItemRow, SpellRow } from './types';

export const ADDABLE_TO_SHEET: CompendiumKind[] = ['feats', 'spells', 'items'];

const FEAT_TYPES = new Set(['ancestry', 'class', 'skill', 'general', 'bonus']);

export function featToSheet(row: FeatRow, characterLevel: number): Feat {
  const type: Feat['type'] =
    row.ty === 'class' && row.t?.includes('archetype')
      ? 'archetype'
      : row.ty && FEAT_TYPES.has(row.ty)
        ? (row.ty as Feat['type'])
        : 'bonus';
  return {
    id: newEntryId('feat'),
    ref: row.id,
    name: row.n.slice(0, 60),
    type,
    level: Math.max(1, Math.min(characterLevel, row.l || 1)),
    notes: '',
  };
}

const SPELL_ACTIONS = new Set(['1', '2', '3', 'reaction', 'free']);

export function spellToSheet(row: SpellRow): Spell {
  const a = row.a ?? '';
  const actions: Spell['actions'] = SPELL_ACTIONS.has(a)
    ? (a as Spell['actions'])
    : /^1\s*(to|-)\s*3/.test(a)
      ? '1-3'
      : a
        ? 'long'
        : '2';
  return {
    id: newEntryId('spell'),
    ref: row.id,
    name: row.n.slice(0, 60),
    rank: row.c ? 0 : Math.max(1, Math.min(10, row.l)),
    kind: row.c ? 'cantrip' : row.f ? 'focus' : 'spell',
    actions,
    prepared: false,
    notes: '',
  };
}

export function itemToSheet(row: ItemRow) {
  const catalog = equipmentFromRows([row]);
  const kind = (Object.keys(catalog) as EquipmentKind[]).find((k) => catalog[k].length > 0);
  const item = kind ? catalog[kind][0] : undefined;
  if (!kind || !item) return null;
  return inventoryFromCatalog(kind, item, newEntryId('item'));
}

/** The patch that adds a compendium entry to a character. */
export function patchFor(kind: CompendiumKind, row: unknown, character: CharacterRow): CharacterPatch | null {
  const sheet = parseCharacter(character);
  switch (kind) {
    case 'feats':
      return { feats: toJson([...sheet.feats, featToSheet(row as FeatRow, sheet.level)]) };
    case 'spells':
      return { spells: toJson([...sheet.spells, spellToSheet(row as SpellRow)]) };
    case 'items': {
      const item = itemToSheet(row as ItemRow);
      return item ? { inventory: toJson([...sheet.inventory, item]) } : null;
    }
    default:
      return null;
  }
}

export function useAddToCharacter() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      kind,
      row,
      character,
    }: {
      kind: CompendiumKind;
      row: unknown;
      character: CharacterRow;
    }) => {
      const patch = patchFor(kind, row, character);
      if (!patch) throw new Error('not addable');
      return unwrap(
        await supabase
          .from('characters')
          .update(sanitizePatch(patch))
          .eq('id', character.id)
          .select('*')
          .single(),
      );
    },
    onSuccess: (row) => putCharacter(qc, row),
  });
}
