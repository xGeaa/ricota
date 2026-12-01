/**
 * Turns a wizard draft into a preview sheet and the insert payload.
 * Kept free of React so it is unit-testable.
 */
import { abilityModifier, validateBoosts, type BoostIssue } from '@/rules/abilities';
import { newEntryId, type Character } from '@/rules/character';
import { ancestryById } from '@/rules/data/ancestries';
import { backgroundById } from '@/rules/data/backgrounds';
import {
  inventoryFromCatalog,
  type CatalogItem,
  type EquipmentCatalog,
  type FeatType,
} from '@/rules/data/catalog';
import {
  allowedKeyAbilities,
  chosenOptions,
  effectiveClass,
  optionGroupsFor,
  optionRankDefaults,
} from '@/rules/data/classOptions';
import { classById, type ClassData } from '@/rules/data/classes';
import type { Feat, InventoryItem } from '@/rules/schemas';
import { computeSheet, type DerivedSheet } from '@/rules/sheet';
import type { SkillId } from '@/rules/types';
import type { CharacterDraft } from '@/stores/characterDraft';

import type { NewCharacter } from './api';

/** Starting money: 15 gp. */
export const STARTING_BUDGET_CP = 1500;

const draftClass = (draft: CharacterDraft): ClassData | undefined =>
  effectiveClass(classById(draft.classId), draft.options);

/** Every skill granted by class, background and class options, with duplicates. */
function grantedList(draft: CharacterDraft): { list: SkillId[]; pending: number } {
  const classData = classById(draft.classId);
  const background = backgroundById(draft.backgroundId);
  const list: SkillId[] = [];
  let pending = 0;
  classData?.trainedSkills.forEach((entry, index) => {
    if (typeof entry === 'string') list.push(entry);
    else {
      const pick = draft.classSkillChoices[index];
      if (pick) list.push(pick);
      else pending += 1;
    }
  });
  if (background) list.push(...background.skills);
  for (const option of chosenOptions(draft.options)) list.push(...option.skills);
  return { list, pending };
}

/** Skills granted automatically and still-open "one of" picks. */
export function grantedSkills(draft: CharacterDraft): { fixed: SkillId[]; pending: number } {
  const { list, pending } = grantedList(draft);
  return { fixed: [...new Set(list)], pending };
}

/**
 * Number of additional trained skills: class allowance + Int modifier, plus a
 * replacement for each skill granted twice, plus one when the background lets
 * the player choose its skill.
 */
export function extraSkillAllowance(draft: CharacterDraft, intMod: number): number {
  const classData = classById(draft.classId);
  const background = backgroundById(draft.backgroundId);
  if (!classData) return 0;
  const { list } = grantedList(draft);
  const overlap = list.length - new Set(list).size;
  const backgroundChoice = background && background.skills.length === 0 ? 1 : 0;
  return Math.max(0, classData.additionalSkills + intMod + overlap + backgroundChoice);
}

export interface FeatSlot {
  type: FeatType;
  /** Feats of this type the rules give at 1st level. */
  count: number;
}

/** Feats a 1st-level character picks (background skill feats are automatic). */
export function featSlots(draft: CharacterDraft): FeatSlot[] {
  const classData = classById(draft.classId);
  const slots: FeatSlot[] = [{ type: 'ancestry', count: 1 }];
  if (classData?.classFeatAt1) slots.push({ type: 'class', count: 1 });
  if (classData?.skillFeats === 'every') slots.push({ type: 'skill', count: 1 });
  return slots;
}

/** Skill feats granted by the background, as sheet entries. */
export function backgroundFeats(draft: CharacterDraft): Feat[] {
  const background = backgroundById(draft.backgroundId);
  return (background?.feats ?? []).map((name, i) => ({
    id: `feat-bg-${i}`,
    name: name.slice(0, 60),
    type: 'skill',
    level: 1,
    notes: '',
  }));
}

export function draftToCharacter(draft: CharacterDraft): Character {
  const { fixed } = grantedSkills(draft);
  const skillRanks: Partial<Record<SkillId, number>> = {};
  for (const s of [...fixed, ...draft.extraSkills]) skillRanks[s] = 1;
  const background = backgroundById(draft.backgroundId);
  const rankOverrides: Record<string, number> = {};
  for (const id of Object.values(draft.options)) Object.assign(rankOverrides, optionRankDefaults(id));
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
    lores: (background?.lores ?? []).map((lore) => ({ id: `lore-${lore.id}`, name: lore.id, rank: 1 })),
    rankOverrides,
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
    feats: [...backgroundFeats(draft), ...draft.feats],
    actions: [],
    details: { options: draft.options },
    notes: '',
    updatedAt: new Date().toISOString(),
  };
}

export function previewSheet(draft: CharacterDraft): DerivedSheet {
  return computeSheet(draftToCharacter(draft));
}

/** Total price of the picked items, in copper pieces. */
export function cartTotal(draft: CharacterDraft, catalog: EquipmentCatalog | null): number {
  if (!catalog) return 0;
  return draft.items.reduce((sum, item) => {
    const entry = (catalog[item.kind] as readonly CatalogItem[]).find((x) => x.id === item.ref);
    return sum + (entry ? entry.price * item.quantity : 0);
  }, 0);
}

export type StepIssue =
  | 'name'
  | 'ancestry'
  | 'heritage'
  | 'background'
  | 'class'
  | 'classOption'
  | 'keyAbility'
  | 'boosts'
  | 'skills'
  | 'feats'
  | 'budget';

/**
 * Problems that block moving on. In free mode only the essentials (name,
 * ancestry, background, class, key attribute) are required.
 */
export function stepIssues(
  draft: CharacterDraft,
  step: string,
  catalog: EquipmentCatalog | null = null,
): StepIssue[] {
  const issues: StepIssue[] = [];
  const ancestry = ancestryById(draft.ancestryId);
  const background = backgroundById(draft.backgroundId);
  const classData = classById(draft.classId);
  const strict = !draft.freeMode;
  switch (step) {
    case 'concept':
      if (!draft.name.trim() || draft.name.trim().length > 60) issues.push('name');
      break;
    case 'ancestry':
      if (!ancestry) issues.push('ancestry');
      else if (strict && !draft.heritageId) issues.push('heritage');
      break;
    case 'background':
      if (!background) issues.push('background');
      break;
    case 'class':
      if (!classData) issues.push('class');
      else {
        if (strict && optionGroupsFor(classData.id).some((g) => !draft.options[g]))
          issues.push('classOption');
        const allowed = strict ? allowedKeyAbilities(classData, draft.options) : undefined;
        if (!draft.keyAbility || (allowed && !allowed.includes(draft.keyAbility))) issues.push('keyAbility');
      }
      break;
    case 'abilities':
      if (strict && boostIssues(draft).length) issues.push('boosts');
      break;
    case 'skills': {
      if (!strict) break;
      const sheet = previewSheet(draft);
      const { pending } = grantedSkills(draft);
      if (pending > 0 || draft.extraSkills.length !== extraSkillAllowance(draft, sheet.mods.int))
        issues.push('skills');
      break;
    }
    case 'feats':
      if (strict) {
        for (const slot of featSlots(draft)) {
          if (draft.feats.filter((f) => f.type === slot.type).length !== slot.count) issues.push('feats');
        }
      }
      break;
    case 'equipment':
      if (strict && cartTotal(draft, catalog) > STARTING_BUDGET_CP) issues.push('budget');
      break;
    default:
      break;
  }
  return [...new Set(issues)];
}

export function boostIssues(draft: CharacterDraft): BoostIssue[] {
  const classData = classById(draft.classId);
  return validateBoosts({
    ancestry: ancestryById(draft.ancestryId),
    background: backgroundById(draft.backgroundId),
    classData: classData
      ? { ...classData, keyAbility: allowedKeyAbilities(classData, draft.options) }
      : undefined,
    keyAbility: draft.keyAbility,
    boosts: draft.boosts,
    level: 1,
  });
}

function currencyFrom(cp: number) {
  const left = Math.max(0, cp);
  return { pp: 0, gp: Math.floor(left / 100), sp: Math.floor((left % 100) / 10), cp: left % 10 };
}

export function draftToInsert(
  draft: CharacterDraft,
  loreName: (id: string, fallback: string) => string,
  catalog: EquipmentCatalog | null = null,
): NewCharacter {
  const character = draftToCharacter(draft);
  const sheet = computeSheet(character);
  const classData = draftClass(draft) as ClassData;
  const details: Record<string, unknown> = { choicesLevel: 1 };
  if (draft.deity.trim()) details.deity = draft.deity.trim();
  if (draft.pronouns.trim()) details.pronouns = draft.pronouns.trim();
  if (Object.keys(draft.options).length) details.options = draft.options;
  if (draft.freeMode) details.freeMode = true;
  // Sorcerer bloodlines fix the tradition (draconic leaves it to the player).
  const tradition = chosenOptions(draft.options).find(
    (o) => o.tradition && o.tradition !== 'choice',
  )?.tradition;
  if (tradition) details.tradition = tradition;

  const inventory: InventoryItem[] = [];
  if (catalog) {
    for (const pick of draft.items) {
      const entry = (catalog[pick.kind] as readonly CatalogItem[]).find((x) => x.id === pick.ref);
      if (entry) inventory.push(inventoryFromCatalog(pick.kind, entry, newEntryId('item'), pick.quantity));
    }
  }
  // Only one suit of armor and one shield start worn.
  let armorWorn = false;
  let shieldWorn = false;
  for (const item of inventory) {
    if (item.kind === 'armor') {
      item.worn = !armorWorn;
      armorWorn = true;
    }
    if (item.kind === 'shield') {
      item.worn = !shieldWorn;
      shieldWorn = true;
    }
  }
  const spent = cartTotal(draft, catalog);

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
    lores: character.lores.map((l) => {
      const lore = backgroundById(draft.backgroundId)?.lores.find((x) => x.id === l.name);
      return { ...l, name: loreName(l.name, lore?.name ?? l.name).slice(0, 40) };
    }),
    rank_overrides: character.rankOverrides,
    hp_current: sheet.hp.max,
    hero_points: 1,
    focus_max: classData.spellcasting?.kind === 'focus' ? 1 : 0,
    focus_points: classData.spellcasting?.kind === 'focus' ? 1 : 0,
    currency: currencyFrom(STARTING_BUDGET_CP - spent),
    inventory: inventory as unknown as NewCharacter['inventory'],
    feats: character.feats.map((f, i) => ({ ...f, id: `feat-${i}-${f.ref ?? 'custom'}`.slice(0, 40) })),
    details: details as NewCharacter['details'],
  };
}

export const intModOf = (sheet: DerivedSheet): number => abilityModifier(sheet.scores.int);
