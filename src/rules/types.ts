/** Core PF2e vocabulary shared by data tables and calculators. */

export const ABILITIES = ['str', 'dex', 'con', 'int', 'wis', 'cha'] as const;
export type Ability = (typeof ABILITIES)[number];

/** 0 untrained · 1 trained · 2 expert · 3 master · 4 legendary */
export type Rank = 0 | 1 | 2 | 3 | 4;
export const RANKS: readonly Rank[] = [0, 1, 2, 3, 4];

export const SKILLS = [
  'acrobatics',
  'arcana',
  'athletics',
  'crafting',
  'deception',
  'diplomacy',
  'intimidation',
  'medicine',
  'nature',
  'occultism',
  'performance',
  'religion',
  'society',
  'stealth',
  'survival',
  'thievery',
] as const;
export type SkillId = (typeof SKILLS)[number];

export const SAVES = ['fortitude', 'reflex', 'will'] as const;
export type SaveId = (typeof SAVES)[number];

export const WEAPON_CATEGORIES = ['unarmed', 'simple', 'martial', 'advanced'] as const;
export type WeaponCategory = (typeof WEAPON_CATEGORIES)[number];

export const ARMOR_CATEGORIES = ['unarmored', 'light', 'medium', 'heavy'] as const;
export type ArmorCategory = (typeof ARMOR_CATEGORIES)[number];

export const TRADITIONS = ['arcane', 'divine', 'occult', 'primal'] as const;
export type Tradition = (typeof TRADITIONS)[number];

export type Size = 'tiny' | 'small' | 'medium' | 'large';
export type Rarity = 'common' | 'uncommon' | 'rare' | 'unique';
export type Vision = 'normal' | 'low-light' | 'darkvision';

/**
 * A rank that improves with level: [[1, 2], [7, 3]] means expert from level 1
 * and master from level 7.
 */
export type RankProgression = readonly (readonly [level: number, rank: Rank])[];

export type DegreeOfSuccess = 'critical_success' | 'success' | 'failure' | 'critical_failure';
