import { parseCharacter, type CharacterRow } from '../character';
import { CLASSES, classById } from '../data/classes';
import { canIncreaseSkill, planLevelUp } from '../levelUp';
import { maxSpellRank, spellSlots } from '../spells';

const fighter = classById('fighter');
const wizard = classById('wizard');
const rogue = classById('rogue');
const sorcerer = classById('sorcerer');
if (!fighter || !wizard || !rogue || !sorcerer) throw new Error('class data missing');

describe('spell slots', () => {
  it('follows the standard 2→3 pattern', () => {
    expect(spellSlots(1, 'standard')).toEqual({ 1: 2 });
    expect(spellSlots(2, 'standard')).toEqual({ 1: 3 });
    expect(spellSlots(5, 'standard')).toEqual({ 1: 3, 2: 3, 3: 2 });
    expect(spellSlots(18, 'standard')[9]).toBe(3);
    expect(spellSlots(19, 'standard')).toMatchObject({ 9: 3, 10: 1 });
  });

  it('gives sorcerers one extra slot per rank', () => {
    expect(spellSlots(1, 'sorcerer')).toEqual({ 1: 3 });
    expect(spellSlots(4, 'sorcerer')).toEqual({ 1: 4, 2: 4 });
  });

  it('caps the highest rank', () => {
    expect(maxSpellRank(1)).toBe(1);
    expect(maxSpellRank(17)).toBe(9);
    expect(maxSpellRank(19)).toBe(10);
  });
});

describe('planLevelUp', () => {
  it('fighter 3: bravery raises Will to expert, skill increase and general feat', () => {
    const plan = planLevelUp(fighter, 3);
    expect(plan.features).toContain('bravery');
    expect(plan.rankChanges).toContainEqual({ key: 'will', from: 1, to: 2 });
    expect(plan.choices).toEqual(['skillIncrease', 'generalFeat']);
  });

  it('fighter 5: boosts, ancestry feat and weapon mastery', () => {
    const plan = planLevelUp(fighter, 5);
    expect(plan.choices).toEqual(expect.arrayContaining(['abilityBoosts', 'skillIncrease', 'ancestryFeat']));
    expect(plan.rankChanges).toContainEqual({ key: 'weapon.martial', from: 2, to: 3 });
  });

  it('even levels grant class and skill feats', () => {
    expect(planLevelUp(fighter, 2).choices).toEqual(['classFeat', 'skillFeat']);
  });

  it('rogues get a skill increase and a skill feat every level', () => {
    expect(planLevelUp(rogue, 3).choices).toEqual(
      expect.arrayContaining(['skillIncrease', 'skillFeat', 'generalFeat']),
    );
    expect(planLevelUp(rogue, 2).choices).toEqual(
      expect.arrayContaining(['skillIncrease', 'skillFeat', 'classFeat']),
    );
  });

  it('wizard 3 unlocks 2nd-rank spells', () => {
    const plan = planLevelUp(wizard, 3);
    expect(plan.newSpellRank).toBe(2);
    expect(plan.slotChanges).toContainEqual({ rank: 2, from: 0, to: 2 });
    expect(plan.choices).toContain('spells');
  });

  it('wizard 7 becomes an expert spellcaster', () => {
    expect(planLevelUp(wizard, 7).rankChanges).toContainEqual({ key: 'spellcasting', from: 1, to: 2 });
  });

  it('every class has a level 1 entry in every progression', () => {
    for (const c of CLASSES) {
      expect(c.perception[0]?.[0]).toBe(1);
      expect(c.classDC[0]?.[0]).toBe(1);
      expect(c.hp).toBeGreaterThan(0);
      expect(c.keyAbility.length).toBeGreaterThan(0);
    }
  });
});

describe('skill increases', () => {
  it('respects the level gates for master and legendary', () => {
    expect(canIncreaseSkill(0, 3)).toBe(true);
    expect(canIncreaseSkill(1, 3)).toBe(true);
    expect(canIncreaseSkill(2, 5)).toBe(false);
    expect(canIncreaseSkill(2, 7)).toBe(true);
    expect(canIncreaseSkill(3, 13)).toBe(false);
    expect(canIncreaseSkill(3, 15)).toBe(true);
    expect(canIncreaseSkill(4, 20)).toBe(false);
  });
});

describe('parseCharacter', () => {
  it('drops malformed JSON entries instead of failing', () => {
    const row = {
      id: 'x',
      owner_id: 'u',
      name: 'Pip',
      level: 1,
      experience: 0,
      ancestry_id: 'halfling',
      heritage_id: null,
      background_id: 'criminal',
      class_id: 'rogue',
      key_ability: 'dex',
      ability_boosts: { free: ['dex', 'nope'] },
      skill_ranks: { stealth: 1 },
      lores: [],
      rank_overrides: {},
      hp_max_bonus: 0,
      focus_max: 0,
      hp_current: 15,
      hp_temp: 0,
      dying: 0,
      wounded: 0,
      hero_points: 1,
      focus_points: 0,
      conditions: [{ id: 'frightened', value: 2 }, { id: 'BAD ID' }],
      shield_raised: false,
      spell_slots_used: {},
      spells: [],
      currency: { gp: 3 },
      inventory: [{ id: 'a', name: 'Rope', bulk: 1 }, { nope: true }],
      feats: [],
      actions: [],
      details: {},
      notes: '',
      created_at: '',
      updated_at: '',
    } satisfies CharacterRow;
    const c = parseCharacter(row);
    expect(c.conditions).toEqual([{ id: 'frightened', value: 2 }]);
    expect(c.inventory).toHaveLength(1);
    expect(c.inventory[0]).toMatchObject({ name: 'Rope', quantity: 1, kind: 'gear' });
    expect(c.currency).toEqual({ cp: 0, sp: 0, gp: 3, pp: 0 });
    expect(c.boosts.free).toEqual([]);
  });
});
