import type { StrikeData } from '../sheet';
import { rollStrikeDamage, strikeDamageExpression } from '../strike';

const strike = (patch: Partial<StrikeData> = {}): StrikeData =>
  ({
    itemId: 'x',
    name: 'Rapier',
    category: 'martial',
    ability: 'dex',
    ranged: false,
    attacks: [9, 4, -1],
    attack: {} as StrikeData['attack'],
    damageDice: 1,
    damageDie: 6,
    damageBonus: 3,
    damageType: 'P',
    traits: ['deadly-d8', 'disarm', 'finesse'],
    damageLabel: '1d6+3 P',
    ...patch,
  }) as StrikeData;

/** Always rolls the given face. */
const fixed = (face: number, sides: number) => () => (face - 1) / sides;

describe('strike damage', () => {
  it('rolls normal damage', () => {
    const r = rollStrikeDamage(strike(), false, fixed(4, 6));
    expect(r.total).toBe(7);
    expect(r.expression).toBe('1d6+3');
    expect(r.extra).toBeNull();
  });

  it('doubles a critical and adds the deadly die after doubling', () => {
    const r = rollStrikeDamage(strike(), true, () => 0.5);
    // d6 → 4, d8 → 5: (4 + 3) × 2 + 5
    expect(r.total).toBe(19);
    expect(r.expression).toBe('2×(1d6+3)+1d8');
    expect(r.extra).toMatchObject({ trait: 'deadly', count: 1, sides: 8 });
  });

  it('scales deadly with striking runes', () => {
    expect(strikeDamageExpression(strike({ damageDice: 3 }), true)).toBe('2×(3d6+3)+2d8');
    expect(strikeDamageExpression(strike({ damageDice: 4 }), true)).toBe('2×(4d6+3)+3d8');
  });

  it('applies fatal: bigger dice and one more die', () => {
    const pick = strike({ name: 'Pick', damageDie: 6, traits: ['fatal-d10'] });
    expect(strikeDamageExpression(pick, false)).toBe('1d6+3');
    expect(strikeDamageExpression(pick, true)).toBe('2×(1d10+3)+1d10');
    const r = rollStrikeDamage(pick, true, () => 0.95);
    expect(r.total).toBe((10 + 3) * 2 + 10);
  });

  it('never deals less than 1 damage on a hit', () => {
    expect(rollStrikeDamage(strike({ damageBonus: -5 }), false, fixed(1, 6)).total).toBe(1);
  });
});
