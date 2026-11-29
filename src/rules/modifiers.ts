/**
 * PF2e modifier stacking: for each typed bonus/penalty only the largest bonus
 * and the worst penalty of that type apply; untyped penalties all stack.
 */
import type { Ability } from './types';

export type Selector =
  | 'all'
  | 'ac'
  | 'perception'
  | 'saving-throw'
  | 'fortitude'
  | 'reflex'
  | 'will'
  | 'attack'
  | 'damage'
  | 'skill-check'
  | 'spell-attack'
  | 'spell-dc'
  | 'class-dc'
  | 'str-skill'
  | 'dex-skill'
  | `${Ability}-based`;

export type ModifierType = 'status' | 'circumstance' | 'item' | 'untyped';

export interface Modifier {
  /** Where it comes from: a condition id, "armor-check", "shield"… */
  source: string;
  type: ModifierType;
  value: number;
  selectors: readonly Selector[];
}

export interface AppliedModifier {
  source: string;
  type: ModifierType;
  value: number;
}

/** Picks the modifiers that apply to a statistic after stacking rules. */
export function applicableModifiers(
  statSelectors: readonly Selector[],
  modifiers: readonly Modifier[],
): AppliedModifier[] {
  const matching = modifiers.filter(
    (m) => m.value !== 0 && m.selectors.some((s) => statSelectors.includes(s)),
  );
  const result: AppliedModifier[] = [];
  const typed: Exclude<ModifierType, 'untyped'>[] = ['status', 'circumstance', 'item'];

  for (const type of typed) {
    const ofType = matching.filter((m) => m.type === type);
    const bonus = ofType.filter((m) => m.value > 0).sort((a, b) => b.value - a.value)[0];
    const penalty = ofType.filter((m) => m.value < 0).sort((a, b) => a.value - b.value)[0];
    if (bonus) result.push({ source: bonus.source, type, value: bonus.value });
    if (penalty) result.push({ source: penalty.source, type, value: penalty.value });
  }
  for (const m of matching.filter((x) => x.type === 'untyped')) {
    result.push({ source: m.source, type: 'untyped', value: m.value });
  }
  return result;
}

export const sumModifiers = (mods: readonly AppliedModifier[]): number =>
  mods.reduce((acc, m) => acc + m.value, 0);
