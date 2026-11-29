import type { Ability, SkillId } from '../types';

export const SKILL_ABILITY: Record<SkillId, Ability> = {
  acrobatics: 'dex',
  arcana: 'int',
  athletics: 'str',
  crafting: 'int',
  deception: 'cha',
  diplomacy: 'cha',
  intimidation: 'cha',
  medicine: 'wis',
  nature: 'wis',
  occultism: 'int',
  performance: 'cha',
  religion: 'wis',
  society: 'int',
  stealth: 'dex',
  survival: 'wis',
  thievery: 'dex',
};

/** Minimum character level to reach each skill rank through increases. */
export const SKILL_RANK_MIN_LEVEL: Record<2 | 3 | 4, number> = { 2: 2, 3: 7, 4: 15 };
