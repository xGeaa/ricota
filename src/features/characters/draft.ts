/**
 * Turns a wizard draft into a preview sheet and the insert payload.
 * Kept free of React so it is unit-testable.
 */
import { validateBoosts, type BoostIssue } from '@/rules/abilities';
import type { Character } from '@/rules/character';
import { ancestryById } from '@/rules/data/ancestries';
import { backgroundById } from '@/rules/data/backgrounds';
import { classById, type ClassData } from '@/rules/data/classes';
import { abilityModifier } from '@/rules/abilities';
import { computeSheet, type DerivedSheet } from '@/rules/sheet';
import type { SkillId } from '@/rules/types';
import type { CharacterDraft } from '@/stores/characterDraft';

import type { NewCharacter } from './api';

/** Skills granted automatically (class + background) and still-open picks. */
export function grantedSkills(draft: CharacterDraft): { fixed: SkillId[]; pending: number } {
  const classData = classById(draft.classId);
  const background = backgroundById(draft.backgroundId);
  const fixed = new Set<SkillId>();
  let pending = 0;
  classData?.trainedSkills.forEach((entry, index) => {
    if (typeof entry === 'string') fixed.add(entry);
    else {
      const pick = draft.classSkillChoices[index];
      if (pick) fixed.add(pick);
      else pending += 1;
    }
  });
  if (background) fixed.add(background.skill);
  return { fixed: [...fixed], pending };
}

/**
 * Number of additional trained skills: class allowance + Int modifier, plus a
 * replacement for each overlap between the class and background skills.
 */
export function extraSkillAllowance(draft: CharacterDraft, intMod: number): number {
  const classData = classById(draft.classId);
  const background = backgroundById(draft.backgroundId);
  if (!classData) return 0;
  const classFixed = classData.trainedSkills.flatMap((entry, i) =>
    typeof entry === 'string'
      ? [entry]
      : draft.classSkillChoices[i]
        ? [draft.classSkillChoices[i] as SkillId]
        : [],
  );
  const overlap = background && classFixed.includes(background.skill) ? 1 : 0;
  return Math.max(0, classData.additionalSkills + intMod + overlap);
}

export function draftToCharacter(draft: CharacterDraft): Character {
  const { fixed } = grantedSkills(draft);
  const skillRanks: Partial<Record<SkillId, number>> = {};
  for (const s of [...fixed, ...draft.extraSkills]) skillRanks[s] = 1;
  const background = backgroundById(draft.backgroundId);
  return {
    id: 'draft',
    ownerId: 'me',
    name: draft.name.trim() || '—',
    level: 1,
    experience: 0,
    ancestryId: draft.ancestryId ?? '',
    heritageId: draft.heritageId,
    backgroundId: draft.backgroundId ?? '',
    classId: draft.classId ?? '',
    keyAbility: draft.keyAbility ?? 'str',
    boosts: draft.boosts,
    skillRanks,
    lores: background ? [{ id: `lore-${background.lore}`, name: background.lore, rank: 1 }] : [],
    rankOverrides: {},
    hpMaxBonus: 0,
    focusMax: 0,
    hpCurrent: 0,
    hpTemp: 0,
    dying: 0,
    wounded: 0,
    heroPoints: 1,
    focusPoints: 0,
    conditions: [],
    shieldRaised: false,
    spellSlotsUsed: {},
    spells: [],
    currency: { cp: 0, sp: 0, gp: 15, pp: 0 },
    inventory: [],
    feats: [],
    actions: [],
    details: {},
    notes: '',
    updatedAt: new Date().toISOString(),
  };
}

export function previewSheet(draft: CharacterDraft): DerivedSheet {
  return computeSheet(draftToCharacter(draft));
}

export type StepIssue =
  'name' | 'ancestry' | 'heritage' | 'background' | 'class' | 'keyAbility' | 'boosts' | 'skills';

export function stepIssues(draft: CharacterDraft, step: string): StepIssue[] {
  const issues: StepIssue[] = [];
  const ancestry = ancestryById(draft.ancestryId);
  const background = backgroundById(draft.backgroundId);
  const classData = classById(draft.classId);
  switch (step) {
    case 'concept':
      if (!draft.name.trim() || draft.name.trim().length > 60) issues.push('name');
      break;
    case 'ancestry':
      if (!ancestry) issues.push('ancestry');
      else if (!draft.heritageId) issues.push('heritage');
      break;
    case 'background':
      if (!background) issues.push('background');
      break;
    case 'class':
      if (!classData) issues.push('class');
      else if (!draft.keyAbility || !classData.keyAbility.includes(draft.keyAbility))
        issues.push('keyAbility');
      break;
    case 'abilities':
      if (boostIssues(draft).length) issues.push('boosts');
      break;
    case 'skills': {
      const sheet = previewSheet(draft);
      const { pending } = grantedSkills(draft);
      if (pending > 0 || draft.extraSkills.length !== extraSkillAllowance(draft, sheet.mods.int))
        issues.push('skills');
      break;
    }
    default:
      break;
  }
  return issues;
}

export function boostIssues(draft: CharacterDraft): BoostIssue[] {
  return validateBoosts({
    ancestry: ancestryById(draft.ancestryId),
    background: backgroundById(draft.backgroundId),
    classData: classById(draft.classId),
    keyAbility: draft.keyAbility,
    boosts: draft.boosts,
    level: 1,
  });
}

export function draftToInsert(draft: CharacterDraft, loreName: (id: string) => string): NewCharacter {
  const character = draftToCharacter(draft);
  const sheet = computeSheet(character);
  const classData = classById(draft.classId) as ClassData;
  const details: Record<string, string> = {};
  if (draft.deity.trim()) details.deity = draft.deity.trim();
  if (draft.pronouns.trim()) details.pronouns = draft.pronouns.trim();
  return {
    name: draft.name.trim(),
    level: 1,
    ancestry_id: character.ancestryId,
    heritage_id: character.heritageId,
    background_id: character.backgroundId,
    class_id: character.classId,
    key_ability: character.keyAbility,
    ability_boosts: { ...draft.boosts, levels: {} },
    skill_ranks: character.skillRanks,
    lores: character.lores.map((l) => ({ ...l, name: loreName(l.name) })),
    hp_current: sheet.hp.max,
    hero_points: 1,
    focus_max: classData.spellcasting?.kind === 'focus' ? 1 : 0,
    focus_points: classData.spellcasting?.kind === 'focus' ? 1 : 0,
    currency: { cp: 0, sp: 0, gp: 15, pp: 0 },
    details,
  };
}

export const intModOf = (sheet: DerivedSheet): number => abilityModifier(sheet.scores.int);
