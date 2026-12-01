/**
 * Strike damage rolls, including critical hits:
 *  - a critical hit doubles the damage (dice and modifiers);
 *  - deadly dX adds one die of that size after doubling (two with greater
 *    striking, three with major striking);
 *  - fatal dX turns the weapon dice into dX and adds one more dX after
 *    doubling.
 */
import { rollDie, type RolledTerm, type RollResult, type Rng } from './dice';
import type { StrikeData } from './sheet';

const traitDie = (traits: readonly string[], name: string): number | null => {
  const hit = traits.find((t) => t.toLowerCase().startsWith(`${name}-`));
  if (!hit) return null;
  const n = parseInt(hit.slice(name.length + 1).replace(/^d/i, ''), 10);
  return Number.isFinite(n) && n > 1 ? n : null;
};

export interface DamageRoll extends RollResult {
  critical: boolean;
  /** Dice added on a critical by deadly or fatal, not doubled. */
  extra: { trait: 'deadly' | 'fatal'; count: number; sides: number; values: number[] } | null;
}

const signed = (n: number) => (n === 0 ? '' : n > 0 ? `+${n}` : `${n}`);

export function strikeDamageExpression(strike: StrikeData, critical: boolean): string {
  const fatal = critical ? traitDie(strike.traits, 'fatal') : null;
  const deadly = critical ? traitDie(strike.traits, 'deadly') : null;
  const die = fatal ?? strike.damageDie;
  const base = `${strike.damageDice}d${die}${signed(strike.damageBonus)}`;
  if (!critical) return base;
  const extra = fatal
    ? `+1d${fatal}`
    : deadly
      ? `+${strike.damageDice >= 3 ? strike.damageDice - 1 : 1}d${deadly}`
      : '';
  return `2×(${base})${extra}`;
}

export function rollStrikeDamage(strike: StrikeData, critical: boolean, rng: Rng = Math.random): DamageRoll {
  const fatal = critical ? traitDie(strike.traits, 'fatal') : null;
  const deadly = critical && !fatal ? traitDie(strike.traits, 'deadly') : null;
  const die = fatal ?? strike.damageDie;
  const values = Array.from({ length: strike.damageDice }, () => rollDie(die, rng));
  const terms: RolledTerm[] = [{ kind: 'dice', sign: 1, count: strike.damageDice, sides: die, values }];
  if (strike.damageBonus !== 0) terms.push({ kind: 'mod', value: strike.damageBonus });
  const base = values.reduce((a, b) => a + b, 0) + strike.damageBonus;

  let extra: DamageRoll['extra'] = null;
  if (fatal) extra = { trait: 'fatal', count: 1, sides: fatal, values: [rollDie(fatal, rng)] };
  else if (deadly) {
    const count = strike.damageDice >= 3 ? strike.damageDice - 1 : 1;
    extra = {
      trait: 'deadly',
      count,
      sides: deadly,
      values: Array.from({ length: count }, () => rollDie(deadly, rng)),
    };
  }
  if (extra)
    terms.push({ kind: 'dice', sign: 1, count: extra.count, sides: extra.sides, values: extra.values });
  const extraTotal = extra ? extra.values.reduce((a, b) => a + b, 0) : 0;

  return {
    expression: strikeDamageExpression(strike, critical),
    terms,
    // Damage is never negative; a critical doubles before adding deadly/fatal.
    total: Math.max(critical ? 0 : 1, (critical ? base * 2 : base) + extraTotal),
    natural: null,
    degree: null,
    dc: null,
    critical,
    extra,
  };
}
