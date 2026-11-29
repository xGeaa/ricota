/**
 * Typed view of a `characters` row. JSON columns are parsed leniently so a
 * malformed entry never takes the whole sheet down.
 */
import type { Tables } from '@/lib/database.types';

import { emptyBoosts, type AbilityBoosts } from './abilities';
import {
  abilityBoostsSchema,
  actionSchema,
  conditionEntrySchema,
  currencySchema,
  detailsSchema,
  featSchema,
  inventoryItemSchema,
  loreSchema,
  parseArray,
  parseOr,
  rankOverridesSchema,
  skillRanksSchema,
  spellSchema,
  spellSlotsUsedSchema,
  type Action,
  type ConditionEntry,
  type Currency,
  type Details,
  type Feat,
  type InventoryItem,
  type Lore,
  type RankOverrides,
  type SkillRanks,
  type Spell,
} from './schemas';
import { ABILITIES, type Ability } from './types';

export type CharacterRow = Tables<'characters'>;

export interface Character {
  id: string;
  ownerId: string;
  name: string;
  level: number;
  experience: number;
  ancestryId: string;
  heritageId: string | null;
  backgroundId: string;
  classId: string;
  keyAbility: Ability;
  boosts: AbilityBoosts;
  skillRanks: SkillRanks;
  lores: Lore[];
  rankOverrides: RankOverrides;
  hpMaxBonus: number;
  focusMax: number;
  hpCurrent: number;
  hpTemp: number;
  dying: number;
  wounded: number;
  heroPoints: number;
  focusPoints: number;
  conditions: ConditionEntry[];
  shieldRaised: boolean;
  spellSlotsUsed: Record<string, number>;
  spells: Spell[];
  currency: Currency;
  inventory: InventoryItem[];
  feats: Feat[];
  actions: Action[];
  details: Details;
  notes: string;
  updatedAt: string;
}

const isAbility = (v: string): v is Ability => (ABILITIES as readonly string[]).includes(v);

export function parseCharacter(row: CharacterRow): Character {
  return {
    id: row.id,
    ownerId: row.owner_id,
    name: row.name,
    level: row.level,
    experience: row.experience,
    ancestryId: row.ancestry_id,
    heritageId: row.heritage_id,
    backgroundId: row.background_id,
    classId: row.class_id,
    keyAbility: isAbility(row.key_ability) ? row.key_ability : 'str',
    boosts: parseOr(abilityBoostsSchema, row.ability_boosts, emptyBoosts()),
    skillRanks: parseOr(skillRanksSchema, row.skill_ranks, {}),
    lores: parseArray(loreSchema, row.lores),
    rankOverrides: parseOr(rankOverridesSchema, row.rank_overrides, {}),
    hpMaxBonus: row.hp_max_bonus,
    focusMax: row.focus_max,
    hpCurrent: row.hp_current,
    hpTemp: row.hp_temp,
    dying: row.dying,
    wounded: row.wounded,
    heroPoints: row.hero_points,
    focusPoints: row.focus_points,
    conditions: parseArray(conditionEntrySchema, row.conditions),
    shieldRaised: row.shield_raised,
    spellSlotsUsed: parseOr(spellSlotsUsedSchema, row.spell_slots_used, {}),
    spells: parseArray(spellSchema, row.spells),
    currency: parseOr(currencySchema, row.currency, { cp: 0, sp: 0, gp: 0, pp: 0 }),
    inventory: parseArray(inventoryItemSchema, row.inventory),
    feats: parseArray(featSchema, row.feats),
    actions: parseArray(actionSchema, row.actions),
    details: parseOr(detailsSchema, row.details, {}),
    notes: row.notes,
    updatedAt: row.updated_at,
  };
}

/** Local unique id for list entries stored inside JSON columns. */
export const newEntryId = (prefix: string): string =>
  `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
