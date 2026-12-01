/**
 * Attribute scores from boost choices. Scores are never stored: they are
 * recomputed from ancestry, background, class key attribute and free boosts.
 * A boost adds +2 below 18 and +1 at 18 or more; a flaw subtracts 2.
 */
import type { AncestryData } from './data/ancestries';
import type { BackgroundData } from './data/backgrounds';
import type { ClassData } from './data/classes';
import { ABILITIES, type Ability } from './types';

export const ABILITY_BOOST_LEVELS = [5, 10, 15, 20] as const;

export interface AbilityBoosts {
  /** Picks for the ancestry's free boosts (or both, with alternate boosts). */
  ancestryFree: Ability[];
  /** Use two free boosts and no flaw instead of the ancestry's fixed ones. */
  alternateAncestry?: boolean;
  backgroundChoice?: Ability | null;
  backgroundFree?: Ability | null;
  /** The four free boosts at 1st level. */
  free: Ability[];
  /** Four boosts at levels 5, 10, 15 and 20, keyed by level. */
  levels: Partial<Record<string, Ability[]>>;
  /** Free mode: score adjustments applied after every boost and flaw. */
  manual?: Partial<Record<Ability, number>>;
}

export const emptyBoosts = (): AbilityBoosts => ({
  ancestryFree: [],
  alternateAncestry: false,
  backgroundChoice: null,
  backgroundFree: null,
  free: [],
  levels: {},
});

export type AbilityScores = Record<Ability, number>;

export type BoostSource = 'ancestry' | 'background' | 'class' | 'free' | 'manual' | `level-${number}`;

export interface AbilityStep {
  source: BoostSource;
  ability: Ability;
  delta: number;
}

export const abilityModifier = (score: number): number => Math.floor((score - 10) / 2);

export const applyBoost = (score: number): number => (score < 18 ? score + 2 : score + 1);

export interface AbilityInput {
  ancestry?: AncestryData;
  background?: BackgroundData;
  classData?: ClassData;
  keyAbility?: Ability | null;
  boosts: AbilityBoosts;
  level: number;
}

/** Ordered list of the boosts and flaws that apply, for breakdown displays. */
export function abilitySteps({
  ancestry,
  background,
  classData,
  keyAbility,
  boosts,
  level,
}: AbilityInput): AbilityStep[] {
  const steps: AbilityStep[] = [];
  if (ancestry) {
    if (boosts.alternateAncestry) {
      boosts.ancestryFree
        .slice(0, 2)
        .forEach((a) => steps.push({ source: 'ancestry', ability: a, delta: 1 }));
    } else {
      ancestry.flaws.forEach((a) => steps.push({ source: 'ancestry', ability: a, delta: -1 }));
      ancestry.boosts.forEach((b) => {
        if (b !== 'free') steps.push({ source: 'ancestry', ability: b, delta: 1 });
      });
      const freeCount = ancestry.boosts.filter((b) => b === 'free').length;
      boosts.ancestryFree
        .slice(0, freeCount)
        .forEach((a) => steps.push({ source: 'ancestry', ability: a, delta: 1 }));
    }
  }
  if (background) {
    if (boosts.backgroundChoice)
      steps.push({ source: 'background', ability: boosts.backgroundChoice, delta: 1 });
    if (boosts.backgroundFree) steps.push({ source: 'background', ability: boosts.backgroundFree, delta: 1 });
  }
  if (classData && keyAbility) steps.push({ source: 'class', ability: keyAbility, delta: 1 });
  boosts.free.slice(0, 4).forEach((a) => steps.push({ source: 'free', ability: a, delta: 1 }));
  for (const lvl of ABILITY_BOOST_LEVELS) {
    if (lvl > level) break;
    (boosts.levels[String(lvl)] ?? [])
      .slice(0, 4)
      .forEach((a) => steps.push({ source: `level-${lvl}`, ability: a, delta: 1 }));
  }
  return steps;
}

export function computeAbilityScores(input: AbilityInput): AbilityScores {
  const scores = Object.fromEntries(ABILITIES.map((a) => [a, 10])) as AbilityScores;
  for (const step of abilitySteps(input)) {
    scores[step.ability] = step.delta > 0 ? applyBoost(scores[step.ability]) : scores[step.ability] - 2;
  }
  for (const a of ABILITIES) {
    const delta = input.boosts.manual?.[a] ?? 0;
    if (delta) scores[a] = Math.max(1, Math.min(30, scores[a] + delta));
  }
  return scores;
}

export const abilityModifiers = (scores: AbilityScores): AbilityScores =>
  Object.fromEntries(ABILITIES.map((a) => [a, abilityModifier(scores[a])])) as AbilityScores;

export type BoostIssue =
  | { code: 'ancestry-free-missing'; needed: number }
  | { code: 'ancestry-duplicate' }
  | { code: 'ancestry-boosts-flawed'; ability: Ability }
  | { code: 'background-choice-missing' }
  | { code: 'background-free-missing' }
  | { code: 'background-duplicate' }
  | { code: 'key-ability-invalid' }
  | { code: 'free-count'; needed: number }
  | { code: 'free-duplicate' }
  | { code: 'level-count'; level: number }
  | { code: 'level-duplicate'; level: number };

const hasDuplicates = (list: readonly Ability[]): boolean => new Set(list).size !== list.length;

/** Validates boost choices; an empty array means the build is legal. */
export function validateBoosts(input: AbilityInput): BoostIssue[] {
  const { ancestry, background, classData, keyAbility, boosts, level } = input;
  const issues: BoostIssue[] = [];

  if (ancestry) {
    const needed = boosts.alternateAncestry ? 2 : ancestry.boosts.filter((b) => b === 'free').length;
    if (boosts.ancestryFree.length < needed) issues.push({ code: 'ancestry-free-missing', needed });
    const fixed = boosts.alternateAncestry ? [] : ancestry.boosts.filter((b): b is Ability => b !== 'free');
    const all = [...fixed, ...boosts.ancestryFree.slice(0, needed)];
    if (hasDuplicates(all)) issues.push({ code: 'ancestry-duplicate' });
  }
  if (background) {
    if (!boosts.backgroundChoice || !background.boosts.includes(boosts.backgroundChoice)) {
      issues.push({ code: 'background-choice-missing' });
    }
    if (!boosts.backgroundFree) issues.push({ code: 'background-free-missing' });
    if (boosts.backgroundChoice && boosts.backgroundChoice === boosts.backgroundFree) {
      issues.push({ code: 'background-duplicate' });
    }
  }
  if (classData && (!keyAbility || !classData.keyAbility.includes(keyAbility))) {
    issues.push({ code: 'key-ability-invalid' });
  }
  if (boosts.free.length !== 4) issues.push({ code: 'free-count', needed: 4 });
  if (hasDuplicates(boosts.free)) issues.push({ code: 'free-duplicate' });

  for (const lvl of ABILITY_BOOST_LEVELS) {
    if (lvl > level) break;
    const picks = boosts.levels[String(lvl)] ?? [];
    if (picks.length !== 4) issues.push({ code: 'level-count', level: lvl });
    if (hasDuplicates(picks)) issues.push({ code: 'level-duplicate', level: lvl });
  }
  return issues;
}
