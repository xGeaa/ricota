import { patchFor, spellToSheet } from '../compendium/addTo';
import { loadEntry, loadIndex, searchRows } from '../compendium/api';
import type { CreatureEntry } from '../compendium/types';
import { refOf } from '../notebook/api';

import type { CharacterRow } from '@/rules/character';
import { loadFeats } from '@/rules/data/catalog';

// Jest hoists these above the imports.
jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/storage', () => ({
  storage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
}));

const row = {
  id: 'c1',
  owner_id: 'u',
  name: 'Pip',
  level: 3,
  feats: [],
  spells: [],
  inventory: [],
} as unknown as CharacterRow;

describe('compendium', () => {
  it('loads indexes and full entries from shards', async () => {
    const creatures = await loadIndex('creatures');
    expect(creatures.length).toBeGreaterThan(2000);
    const goblin = (await loadEntry('creatures', 'goblin-warrior')) as CreatureEntry;
    expect(goblin).toMatchObject({ n: 'Goblin Warrior', l: -1, hp: 6, ac: 16 });
    expect(goblin.st?.[0]).toMatchObject({ n: 'Dogslicer', b: 7 });
    expect(goblin.act?.[0]?.md).toContain('[Steps](actions/step)');
    expect(await loadEntry('creatures', 'nope')).toBeNull();
  });

  it('ranks search results by name match', async () => {
    const spells = await loadIndex('spells');
    expect(searchRows(spells, 'fireball')[0]?.n).toBe('Fireball');
    expect(searchRows(spells, 'FIREB').every((s) => s.n.toLowerCase().includes('fireb'))).toBe(true);
  });

  it('feeds the feat picker, archetype feats included', async () => {
    const feats = await loadFeats();
    expect(feats.some((f) => f.type === 'archetype')).toBe(true);
    expect(feats.find((f) => f.name === 'Sudden Charge')?.owners).toEqual(
      expect.arrayContaining(['fighter']),
    );
  });

  it('adds spells, feats and items to a sheet', async () => {
    const [fireball] = searchRows(await loadIndex('spells'), 'fireball');
    expect(fireball && spellToSheet(fireball)).toMatchObject({
      name: 'Fireball',
      rank: 3,
      kind: 'spell',
      actions: '2',
      ref: 'fireball',
    });

    const [charge] = searchRows(await loadIndex('feats'), 'sudden charge');
    const featPatch = patchFor('feats', charge, row);
    expect(featPatch?.feats).toEqual([
      expect.objectContaining({ name: 'Sudden Charge', type: 'class', level: 1, ref: 'sudden-charge' }),
    ]);

    const [sword] = searchRows(await loadIndex('items'), 'longsword');
    const itemPatch = patchFor('items', sword, row);
    expect(itemPatch?.inventory).toEqual([
      expect.objectContaining({
        name: 'Longsword',
        kind: 'weapon',
        ref: 'longsword',
        weapon: expect.objectContaining({ damageDie: 8 }),
      }),
    ]);
    expect(patchFor('creatures', {}, row)).toBeNull();
  });

  it('reads notebook links defensively', () => {
    expect(refOf({ ref: { kind: 'creatures', id: 'goblin-warrior' } })).toEqual({
      kind: 'creatures',
      id: 'goblin-warrior',
    });
    expect(refOf({ ref: null })).toBeNull();
    expect(refOf({ ref: { kind: 1 } as never })).toBeNull();
  });
});
