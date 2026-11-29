/**
 * Dice expressions ("1d20+7", "2d6+1d4-1") and PF2e degrees of success.
 * Randomness is injectable so tests are deterministic.
 */
import type { DegreeOfSuccess } from './types';

export type DiceTerm =
  { kind: 'dice'; sign: 1 | -1; count: number; sides: number } | { kind: 'mod'; value: number };

export type RolledTerm =
  | { kind: 'dice'; sign: 1 | -1; count: number; sides: number; values: number[] }
  | { kind: 'mod'; value: number };

export interface RollResult {
  expression: string;
  terms: RolledTerm[];
  total: number;
  /** Natural d20 result when the expression has exactly one d20. */
  natural: number | null;
  degree: DegreeOfSuccess | null;
  dc: number | null;
}

export type Rng = () => number;

export const MAX_DICE = 50;
export const STANDARD_DICE = [4, 6, 8, 10, 12, 20, 100] as const;

export type ParseResult =
  | { ok: true; terms: DiceTerm[]; normalized: string }
  | { ok: false; error: 'empty' | 'syntax' | 'tooMany' | 'sides' };

export function parseDice(input: string): ParseResult {
  const trimmed = input.trim().toLowerCase().replace(/−/g, '-');
  if (!trimmed) return { ok: false, error: 'empty' };
  // Whitespace is only allowed around operators ("1d20 7" is ambiguous).
  if (/[\dd]\s+[\dd]/.test(trimmed)) return { ok: false, error: 'syntax' };
  const source = trimmed.replace(/\s+/g, '');
  const pattern = /([+-]?)(?:(\d*)d(\d+)|(\d+))/gy;
  const terms: DiceTerm[] = [];
  let consumed = 0;
  let match: RegExpExecArray | null;
  let totalDice = 0;
  while ((match = pattern.exec(source)) !== null) {
    if (match[0] === '') break;
    if (terms.length > 0 && !match[1]) return { ok: false, error: 'syntax' };
    const sign: 1 | -1 = match[1] === '-' ? -1 : 1;
    if (match[3] !== undefined) {
      const count = match[2] ? parseInt(match[2], 10) : 1;
      const sides = parseInt(match[3], 10);
      if (count < 1) return { ok: false, error: 'syntax' };
      if (sides < 2 || sides > 1000) return { ok: false, error: 'sides' };
      totalDice += count;
      if (totalDice > MAX_DICE) return { ok: false, error: 'tooMany' };
      terms.push({ kind: 'dice', sign, count, sides });
    } else if (match[4] !== undefined) {
      const value = parseInt(match[4], 10);
      if (value > 999) return { ok: false, error: 'syntax' };
      terms.push({ kind: 'mod', value: sign * value });
    }
    consumed = pattern.lastIndex;
  }
  if (consumed !== source.length || terms.length === 0) return { ok: false, error: 'syntax' };
  return { ok: true, terms, normalized: formatTerms(terms) };
}

export function formatTerms(terms: DiceTerm[]): string {
  return terms
    .map((t, i) => {
      if (t.kind === 'dice') {
        const prefix = t.sign < 0 ? '-' : i === 0 ? '' : '+';
        return `${prefix}${t.count}d${t.sides}`;
      }
      if (t.value < 0) return `${t.value}`;
      return i === 0 ? `${t.value}` : `+${t.value}`;
    })
    .join('');
}

const defaultRng: Rng = Math.random;

export const rollDie = (sides: number, rng: Rng = defaultRng): number => Math.floor(rng() * sides) + 1;

/**
 * PF2e: beat the DC by 10 → critical success, meet it → success, miss by 10 →
 * critical failure. A natural 20 improves the degree by one step and a
 * natural 1 worsens it by one step.
 */
export function degreeOfSuccess(total: number, dc: number, natural: number | null = null): DegreeOfSuccess {
  const ladder: DegreeOfSuccess[] = ['critical_failure', 'failure', 'success', 'critical_success'];
  let step = total >= dc + 10 ? 3 : total >= dc ? 2 : total <= dc - 10 ? 0 : 1;
  if (natural === 20) step = Math.min(3, step + 1);
  if (natural === 1) step = Math.max(0, step - 1);
  return ladder[step] ?? 'failure';
}

export function rollTerms(terms: DiceTerm[], options: { dc?: number | null; rng?: Rng } = {}): RollResult {
  const rng = options.rng ?? defaultRng;
  const rolled: RolledTerm[] = terms.map((t) =>
    t.kind === 'dice' ? { ...t, values: Array.from({ length: t.count }, () => rollDie(t.sides, rng)) } : t,
  );
  const total = rolled.reduce(
    (acc, t) => acc + (t.kind === 'dice' ? t.sign * t.values.reduce((a, b) => a + b, 0) : t.value),
    0,
  );
  const d20s = rolled.filter(
    (t): t is Extract<RolledTerm, { kind: 'dice' }> => t.kind === 'dice' && t.sides === 20,
  );
  const natural =
    d20s.length === 1 && d20s[0]?.count === 1 && d20s[0].sign === 1 ? (d20s[0].values[0] ?? null) : null;
  const dc = options.dc ?? null;
  return {
    expression: formatTerms(terms),
    terms: rolled,
    total,
    natural,
    dc,
    degree: dc === null ? null : degreeOfSuccess(total, dc, natural),
  };
}

export function roll(expression: string, options: { dc?: number | null; rng?: Rng } = {}): RollResult | null {
  const parsed = parseDice(expression);
  return parsed.ok ? rollTerms(parsed.terms, options) : null;
}

/** "1d20+7" for a check with a modifier. */
export const checkExpression = (modifier: number): string =>
  modifier === 0 ? '1d20' : modifier > 0 ? `1d20+${modifier}` : `1d20${modifier}`;
