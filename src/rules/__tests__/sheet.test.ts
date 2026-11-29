import { applicableModifiers } from '../modifiers';
import { proficiencyBonus, rankAt } from '../proficiency';
import { computeBulk, computeSheet, formatBonus, resolveConditions } from '../sheet';
import { battleAxe, brunhilda, chainMail, elandril } from './fixtures';

describe('proficiency', () => {
  it('adds rank × 2 + level once trained', () => {
    expect(proficiencyBonus(0, 5)).toBe(0);
    expect(proficiencyBonus(1, 1)).toBe(3);
    expect(proficiencyBonus(2, 3)).toBe(7);
    expect(proficiencyBonus(4, 20)).toBe(28);
  });

  it('reads progression tables by level', () => {
    const table = [
      [1, 1],
      [7, 2],
      [15, 3],
    ] as const;
    expect(rankAt(table, 1)).toBe(1);
    expect(rankAt(table, 6)).toBe(1);
    expect(rankAt(table, 7)).toBe(2);
    expect(rankAt(table, 20)).toBe(3);
    expect(rankAt([], 10)).toBe(0);
  });
});

describe('computeSheet · dwarf fighter 3', () => {
  const sheet = computeSheet(brunhilda());

  it('derives max HP from ancestry, class and Constitution', () => {
    expect(sheet.hp.max).toBe(10 + (10 + 3) * 3);
  });

  it('computes AC with armor, capped Dex and proficiency', () => {
    // 10 + Dex 1 (cap 1) + trained (2+3) + armor 4
    expect(sheet.ac.total).toBe(20);
    expect(sheet.ac.armorName).toBe('Chain mail');
  });

  it('computes perception and saves from class progression', () => {
    expect(sheet.perception.total).toBe(9);
    expect(sheet.perception.rank).toBe(2);
    expect(sheet.saves.fortitude.total).toBe(10);
    expect(sheet.saves.reflex.total).toBe(8);
    expect(sheet.saves.will.total).toBe(9); // Bravery: expert Will at 3rd
  });

  it('computes strikes with the multiple attack penalty', () => {
    const axe = sheet.strikes.find((s) => s.itemId === 'axe');
    expect(axe?.attacks).toEqual([11, 6, 1]);
    expect(axe?.damageLabel).toBe('1d8+4 S');
    const fist = sheet.strikes.find((s) => s.itemId === 'fist');
    expect(fist?.attacks).toEqual([11, 7, 3]); // agile: −4/−8
  });

  it('computes skills and class DC', () => {
    expect(sheet.skills.athletics.total).toBe(9);
    expect(sheet.skills.acrobatics.total).toBe(1);
    expect(sheet.classDC.dc).toBe(19);
  });

  it('meets the armor Strength requirement: no check penalty and reduced speed penalty', () => {
    expect(sheet.skills.athletics.modifiers).toEqual([]);
    expect(sheet.speed).toBe(20);
  });

  it('applies the check penalty when Strength is too low', () => {
    const weak = computeSheet(
      brunhilda({
        boosts: {
          ...brunhilda().boosts,
          ancestryFree: ['dex'],
          backgroundChoice: 'con',
          backgroundFree: 'dex',
        },
      }),
    );
    expect(weak.scores.str).toBe(14);
    expect(weak.skills.athletics.modifiers).toContainEqual({
      source: 'armor-check',
      type: 'untyped',
      value: -2,
    });
    expect(weak.skills.medicine.modifiers).toEqual([]);
    expect(weak.speed).toBe(15);
  });

  it('adds a raised shield to AC', () => {
    expect(computeSheet(brunhilda({ shieldRaised: true })).ac.total).toBe(22);
  });
});

describe('conditions', () => {
  it('frightened applies a status penalty to every check and DC', () => {
    const s = computeSheet(brunhilda({ conditions: [{ id: 'frightened', value: 2 }] }));
    expect(s.ac.total).toBe(18);
    expect(s.perception.total).toBe(7);
    expect(s.strikes[0]?.attacks[0]).toBe(9);
    expect(s.classDC.dc).toBe(17);
  });

  it('status penalties do not stack; different types do', () => {
    const s = computeSheet(
      brunhilda({
        conditions: [{ id: 'frightened', value: 2 }, { id: 'clumsy', value: 1 }, { id: 'off-guard' }],
      }),
    );
    expect(s.saves.reflex.total).toBe(8 - 2);
    expect(s.ac.total).toBe(20 - 2 - 2);
  });

  it('expands implied conditions (unconscious → off-guard, blinded, prone)', () => {
    const resolved = resolveConditions([{ id: 'unconscious' }]);
    expect(resolved.active.map((c) => c.id).sort()).toEqual(['blinded', 'off-guard', 'prone', 'unconscious']);
    const s = computeSheet(brunhilda({ conditions: [{ id: 'unconscious' }] }));
    expect(s.ac.total).toBe(20 - 4 - 2);
    expect(s.perception.total).toBe(9 - 4);
  });

  it('enfeebled reduces Strength-based attacks and damage', () => {
    const s = computeSheet(brunhilda({ conditions: [{ id: 'enfeebled', value: 2 }] }));
    const axe = s.strikes.find((x) => x.itemId === 'axe');
    expect(axe?.attacks[0]).toBe(9);
    expect(axe?.damageLabel).toBe('1d8+2 S');
    expect(s.skills.medicine.total).toBe(s.skills.medicine.base);
  });

  it('drained lowers max HP by level × value; doomed lowers the dying threshold', () => {
    const s = computeSheet(
      brunhilda({
        conditions: [
          { id: 'drained', value: 1 },
          { id: 'doomed', value: 1 },
        ],
      }),
    );
    expect(s.hp.max).toBe(49 - 3);
    expect(s.saves.fortitude.total).toBe(9);
    expect(s.dyingMax).toBe(3);
  });

  it('tracks action changes and immobilization', () => {
    const s = computeSheet(brunhilda({ conditions: [{ id: 'slowed', value: 1 }, { id: 'grabbed' }] }));
    expect(s.actionDelta).toBe(-1);
    expect(s.speed).toBe(0);
  });

  it('applicableModifiers keeps the best bonus and worst penalty per type', () => {
    const mods = applicableModifiers(
      ['ac'],
      [
        { source: 'a', type: 'status', value: -1, selectors: ['ac'] },
        { source: 'b', type: 'status', value: -3, selectors: ['ac'] },
        { source: 'c', type: 'circumstance', value: 2, selectors: ['ac'] },
        { source: 'd', type: 'untyped', value: -1, selectors: ['ac'] },
        { source: 'e', type: 'untyped', value: -1, selectors: ['ac'] },
        { source: 'f', type: 'status', value: -5, selectors: ['will'] },
      ],
    );
    expect(mods.map((m) => m.source)).toEqual(['b', 'c', 'd', 'e']);
  });
});

describe('computeSheet · elf wizard 3', () => {
  const sheet = computeSheet(elandril());

  it('derives spellcasting from the key attribute', () => {
    expect(sheet.spellcasting?.tradition).toBe('arcane');
    expect(sheet.spellcasting?.attack.total).toBe(9);
    expect(sheet.spellcasting?.dc.dc).toBe(19);
    expect(sheet.spellcasting?.slots).toEqual({ 1: 3, 2: 2 });
  });

  it('uses unarmored defense', () => {
    expect(sheet.ac.total).toBe(10 + 3 + 5);
    expect(sheet.hp.max).toBe(24);
  });

  it('respects rank overrides', () => {
    const s = computeSheet(elandril({ rankOverrides: { perception: 2 } }));
    expect(s.perception.total).toBe(2 + 7);
  });
});

describe('bulk', () => {
  it('sums light items in tens and coins in thousands', () => {
    const light = {
      ...battleAxe,
      id: 'l',
      bulk: 0.1,
      quantity: 12,
      weapon: undefined,
      kind: 'gear' as const,
    };
    const info = computeBulk([chainMail, light], { cp: 0, sp: 0, gp: 1500, pp: 0 }, 0);
    expect(info.total).toBe(2 + 1 + 1);
    expect(info.light).toBe(2);
    expect(info.encumberedAt).toBe(5);
    expect(info.encumbered).toBe(false);
  });

  it('becomes encumbered above 5 + Str and applies clumsy 1', () => {
    const heavy = { ...battleAxe, id: 'h', bulk: 3, quantity: 3 };
    const s = computeSheet(brunhilda({ inventory: [...brunhilda().inventory, heavy] }));
    expect(s.bulk.total).toBe(13);
    expect(s.bulk.encumbered).toBe(true);
    expect(s.conditions.map((c) => c.id)).toEqual(expect.arrayContaining(['encumbered', 'clumsy']));
    expect(s.speed).toBe(10);
  });
});

it('formats bonuses with a proper minus sign', () => {
  expect(formatBonus(3)).toBe('+3');
  expect(formatBonus(0)).toBe('+0');
  expect(formatBonus(-2)).toBe('−2');
});
