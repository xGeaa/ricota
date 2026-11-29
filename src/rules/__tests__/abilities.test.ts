import { abilityModifier, applyBoost, computeAbilityScores, emptyBoosts, validateBoosts } from '../abilities';
import { ancestryById } from '../data/ancestries';
import { backgroundById } from '../data/backgrounds';
import { classById } from '../data/classes';
import { brunhilda } from './fixtures';

const dwarf = ancestryById('dwarf');
const warrior = backgroundById('warrior');
const fighter = classById('fighter');

describe('ability modifiers', () => {
  it.each([
    [8, -1],
    [9, -1],
    [10, 0],
    [11, 0],
    [12, 1],
    [18, 4],
    [19, 4],
    [20, 5],
    [24, 7],
  ])('score %i → modifier %i', (score, mod) => {
    expect(abilityModifier(score)).toBe(mod);
  });

  it('boosts add 2 below 18 and 1 from 18 up', () => {
    expect(applyBoost(10)).toBe(12);
    expect(applyBoost(16)).toBe(18);
    expect(applyBoost(18)).toBe(19);
    expect(applyBoost(19)).toBe(20);
  });
});

describe('computeAbilityScores', () => {
  it('builds a dwarf fighter from ancestry, background, class and free boosts', () => {
    const c = brunhilda();
    const scores = computeAbilityScores({
      ancestry: dwarf,
      background: warrior,
      classData: fighter,
      keyAbility: c.keyAbility,
      boosts: c.boosts,
      level: c.level,
    });
    expect(scores).toEqual({ str: 18, dex: 12, con: 16, int: 10, wis: 14, cha: 8 });
  });

  it('applies level 5 boosts with the 18+ rule', () => {
    const c = brunhilda({ level: 5 });
    c.boosts.levels['5'] = ['str', 'dex', 'con', 'wis'];
    const scores = computeAbilityScores({
      ancestry: dwarf,
      background: warrior,
      classData: fighter,
      keyAbility: 'str',
      boosts: c.boosts,
      level: 5,
    });
    expect(scores.str).toBe(19);
    expect(scores.con).toBe(18);
    expect(scores.dex).toBe(14);
  });

  it('ignores level boosts above the current level', () => {
    const c = brunhilda({ level: 4 });
    c.boosts.levels['5'] = ['str', 'dex', 'con', 'wis'];
    const scores = computeAbilityScores({
      ancestry: dwarf,
      background: warrior,
      classData: fighter,
      keyAbility: 'str',
      boosts: c.boosts,
      level: 4,
    });
    expect(scores.str).toBe(18);
  });

  it('supports alternate ancestry boosts (two free, no flaw)', () => {
    const scores = computeAbilityScores({
      ancestry: dwarf,
      boosts: { ...emptyBoosts(), alternateAncestry: true, ancestryFree: ['cha', 'int'] },
      level: 1,
    });
    expect(scores).toMatchObject({ cha: 12, int: 12, con: 10, wis: 10 });
  });
});

describe('validateBoosts', () => {
  it('accepts a complete legal build', () => {
    const c = brunhilda();
    expect(
      validateBoosts({
        ancestry: dwarf,
        background: warrior,
        classData: fighter,
        keyAbility: 'str',
        boosts: c.boosts,
        level: 3,
      }),
    ).toEqual([]);
  });

  it('reports missing and duplicated choices', () => {
    const issues = validateBoosts({
      ancestry: dwarf,
      background: warrior,
      classData: fighter,
      keyAbility: 'int',
      boosts: {
        ...emptyBoosts(),
        ancestryFree: ['con'],
        backgroundChoice: 'str',
        backgroundFree: 'str',
        free: ['str', 'str'],
      },
      level: 1,
    });
    const codes = issues.map((i) => i.code);
    expect(codes).toEqual(
      expect.arrayContaining([
        'ancestry-duplicate',
        'background-duplicate',
        'key-ability-invalid',
        'free-count',
        'free-duplicate',
      ]),
    );
  });

  it('requires the level 5 boosts once the character reaches level 5', () => {
    const c = brunhilda({ level: 5 });
    const issues = validateBoosts({
      ancestry: dwarf,
      background: warrior,
      classData: fighter,
      keyAbility: 'str',
      boosts: c.boosts,
      level: 5,
    });
    expect(issues).toContainEqual({ code: 'level-count', level: 5 });
  });
});
