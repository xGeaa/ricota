/**
 * Class options chosen at 1st level (barbarian instinct, cleric doctrine,
 * sorcerer bloodline, rogue racket…). The list is generated from the Foundry
 * VTT pf2e data (scripts/import-pf2e.mjs); the mechanical effects the sheet
 * applies are declared here by hand.
 */
import type { Ability, Rank, RankProgression, Rarity, SkillId, Tradition } from '../types';
import type { ClassData } from './classes';
import optionRows from './pf2e/subclasses.json';

export interface ClassOptionData {
  id: string;
  name: string;
  class: string;
  /** e.g. 'barbarian-instinct'; translated via rules.optionGroups.<group>. */
  group: string;
  /** Skills the option trains. */
  skills: readonly SkillId[];
  /** Sorcerer bloodline tradition ('choice' = pick one, e.g. draconic). */
  tradition?: Tradition | 'choice';
  rarity: Rarity;
  source: string;
}

export const CLASS_OPTIONS = optionRows as readonly ClassOptionData[];

/** Groups a class must pick at 1st level, in display order. */
export const OPTION_GROUPS: Readonly<Record<string, readonly string[]>> = {
  alchemist: ['alchemist-research-field'],
  barbarian: ['barbarian-instinct'],
  bard: ['bard-muse'],
  champion: ['champion-cause'],
  cleric: ['cleric-doctrine'],
  druid: ['druid-order'],
  ranger: ['ranger-hunters-edge'],
  rogue: ['rogue-racket'],
  sorcerer: ['sorcerer-bloodline'],
  wizard: ['wizard-arcane-school', 'wizard-arcane-thesis'],
};

export const optionGroupsFor = (classId: string | null | undefined): readonly string[] =>
  (classId && OPTION_GROUPS[classId]) || [];

export const optionsInGroup = (group: string): ClassOptionData[] =>
  CLASS_OPTIONS.filter((o) => o.group === group);

const index = new Map(CLASS_OPTIONS.map((o) => [o.id, o]));
export const classOptionById = (id: string | null | undefined): ClassOptionData | undefined =>
  id ? index.get(id) : undefined;

/** Chosen options of a character, from details.options. */
export const chosenOptions = (options: Readonly<Record<string, string>> | undefined): ClassOptionData[] =>
  Object.values(options ?? {}).flatMap((id) => index.get(id) ?? []);

/** Key attribute each Player Core racket allows besides Dexterity (null = Dex only). */
const RACKET_KEY: Readonly<Record<string, Ability | null>> = {
  thief: null,
  ruffian: 'str',
  scoundrel: 'cha',
  mastermind: 'int',
};

/** Key attributes allowed by the class once its options are chosen. */
export function allowedKeyAbilities(
  classData: ClassData,
  options: Readonly<Record<string, string>> | undefined,
): readonly Ability[] {
  if (classData.id !== 'rogue') return classData.keyAbility;
  const racket = options?.['rogue-racket'];
  if (!racket) return classData.keyAbility;
  // Rackets from other books: Dexterity or any rogue option.
  if (!(racket in RACKET_KEY)) return classData.keyAbility;
  const extra = RACKET_KEY[racket];
  return extra ? ['dex', extra] : ['dex'];
}

/** Proficiencies an option grants at creation on top of the class table. */
export function optionRankDefaults(optionId: string): Partial<Record<'medium', Rank>> {
  return optionId === 'ruffian' ? { medium: 1 } : {};
}

const T: Rank = 1;
const E: Rank = 2;
const M: Rank = 3;

/**
 * Warpriest doctrine (Player Core): armor and Fortitude early, martial weapons
 * from 3rd, weapon expertise at 7th and slower spellcasting. Everything can
 * still be corrected per character with rank overrides.
 */
const WARPRIEST: Partial<ClassData> = {
  saves: {
    fortitude: [
      [1, E],
      [15, M],
    ],
    reflex: [
      [1, T],
      [11, E],
    ],
    will: [
      [1, E],
      [9, M],
    ],
  },
  weapons: {
    unarmed: [
      [1, T],
      [7, E],
    ],
    simple: [
      [1, T],
      [7, E],
    ],
    martial: [
      [3, T],
      [7, E],
    ],
    advanced: [],
  },
  armor: {
    unarmored: [
      [1, T],
      [13, E],
    ],
    light: [
      [1, T],
      [13, E],
    ],
    medium: [
      [1, T],
      [13, E],
    ],
    heavy: [],
  },
};

const warpriestSpellcasting: RankProgression = [
  [1, T],
  [11, E],
  [19, M],
];

/** The class table adjusted for the chosen options. */
export function effectiveClass(
  classData: ClassData | undefined,
  options: Readonly<Record<string, string>> | undefined,
): ClassData | undefined {
  if (!classData) return classData;
  if (classData.id === 'cleric' && options?.['cleric-doctrine'] === 'warpriest') {
    return {
      ...classData,
      ...WARPRIEST,
      spellcasting: classData.spellcasting
        ? { ...classData.spellcasting, progression: warpriestSpellcasting }
        : null,
    };
  }
  return classData;
}
