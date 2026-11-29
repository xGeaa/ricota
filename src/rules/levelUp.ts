/**
 * What a character gains when reaching a level, and the choices the guided
 * level-up flow walks through.
 */
import { ABILITY_BOOST_LEVELS } from './abilities';
import type { ClassData } from './data/classes';
import { SKILL_RANK_MIN_LEVEL } from './data/skills';
import { rankAt } from './proficiency';
import { maxSpellRank, spellSlots } from './spells';
import { ARMOR_CATEGORIES, SAVES, WEAPON_CATEGORIES, type Rank, type RankProgression } from './types';

export type LevelChoice =
  'abilityBoosts' | 'skillIncrease' | 'ancestryFeat' | 'classFeat' | 'skillFeat' | 'generalFeat' | 'spells';

export interface RankChange {
  key: string;
  from: Rank;
  to: Rank;
}

export interface LevelUpPlan {
  level: number;
  features: string[];
  rankChanges: RankChange[];
  choices: LevelChoice[];
  /** A new spell rank becomes available at this level. */
  newSpellRank: number | null;
  slotChanges: { rank: number; from: number; to: number }[];
}

export const ANCESTRY_FEAT_LEVELS = [1, 5, 9, 13, 17] as const;
export const GENERAL_FEAT_LEVELS = [3, 7, 11, 15, 19] as const;

export const hasAbilityBoosts = (level: number): boolean =>
  (ABILITY_BOOST_LEVELS as readonly number[]).includes(level);

export function hasSkillIncrease(classData: ClassData, level: number): boolean {
  if (level < 2) return false;
  return classData.skillIncreases === 'every' ? true : level >= 3 && level % 2 === 1;
}

export function hasSkillFeat(classData: ClassData, level: number): boolean {
  return classData.skillFeats === 'every' ? true : level % 2 === 0;
}

export function hasClassFeat(classData: ClassData, level: number): boolean {
  return level % 2 === 0 || (level === 1 && classData.classFeatAt1);
}

/** Can a skill at `current` rank be increased at `level`? */
export function canIncreaseSkill(current: Rank, level: number): boolean {
  if (current >= 4) return false;
  if (current === 0) return true;
  const next = (current + 1) as 2 | 3 | 4;
  return level >= SKILL_RANK_MIN_LEVEL[next];
}

function compare(key: string, progression: RankProgression, level: number, into: RankChange[]): void {
  const from = rankAt(progression, level - 1);
  const to = rankAt(progression, level);
  if (to > from) into.push({ key, from, to });
}

export function planLevelUp(classData: ClassData, level: number): LevelUpPlan {
  const rankChanges: RankChange[] = [];
  compare('perception', classData.perception, level, rankChanges);
  for (const save of SAVES) compare(save, classData.saves[save], level, rankChanges);
  compare('classDC', classData.classDC, level, rankChanges);
  if (classData.spellcasting) compare('spellcasting', classData.spellcasting.progression, level, rankChanges);
  for (const w of WEAPON_CATEGORIES) compare(`weapon.${w}`, classData.weapons[w], level, rankChanges);
  for (const a of ARMOR_CATEGORIES) compare(`armor.${a}`, classData.armor[a], level, rankChanges);

  const choices: LevelChoice[] = [];
  if (hasAbilityBoosts(level)) choices.push('abilityBoosts');
  if (hasSkillIncrease(classData, level)) choices.push('skillIncrease');
  if ((ANCESTRY_FEAT_LEVELS as readonly number[]).includes(level)) choices.push('ancestryFeat');
  if (hasClassFeat(classData, level)) choices.push('classFeat');
  if (hasSkillFeat(classData, level)) choices.push('skillFeat');
  if ((GENERAL_FEAT_LEVELS as readonly number[]).includes(level)) choices.push('generalFeat');

  let newSpellRank: number | null = null;
  const slotChanges: LevelUpPlan['slotChanges'] = [];
  const sc = classData.spellcasting;
  if (sc?.slots) {
    const before = spellSlots(level - 1, sc.slots);
    const after = spellSlots(level, sc.slots);
    for (const [rankStr, to] of Object.entries(after)) {
      const rank = Number(rankStr);
      const from = before[rank] ?? 0;
      if (to !== from) slotChanges.push({ rank, from, to });
    }
    const top = maxSpellRank(level);
    if (top > maxSpellRank(level - 1)) newSpellRank = top;
    choices.push('spells');
  }

  const features = classData.features.filter(([lvl]) => lvl === level).map(([, id]) => id);
  return { level, features, rankChanges, choices, newSpellRank, slotChanges };
}
