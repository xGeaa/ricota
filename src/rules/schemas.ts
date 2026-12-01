/**
 * Zod schemas for the JSON columns of `characters` and for user input.
 * Rows coming from the server are parsed leniently (invalid parts fall back to
 * defaults instead of crashing the sheet); writes are validated strictly.
 */
import { z } from 'zod';

import { ABILITIES, SKILLS, TRADITIONS, WEAPON_CATEGORIES } from './types';

export const abilitySchema = z.enum(ABILITIES);
export const skillSchema = z.enum(SKILLS);
export const rankSchema = z.number().int().min(0).max(4);
const idSchema = z.string().regex(/^[a-z0-9-]{1,40}$/);
const shortText = (max: number) => z.string().trim().max(max);

export const abilityBoostsSchema = z.object({
  ancestryFree: z.array(abilitySchema).max(3).default([]),
  alternateAncestry: z.boolean().optional().default(false),
  backgroundChoice: abilitySchema.nullable().optional().default(null),
  backgroundFree: abilitySchema.nullable().optional().default(null),
  free: z.array(abilitySchema).max(4).default([]),
  levels: z.record(z.string().regex(/^(5|10|15|20)$/), z.array(abilitySchema).max(4)).default({}),
  /** Free mode: score adjustments applied after every boost and flaw. */
  manual: z.partialRecord(abilitySchema, z.number().int().min(-10).max(20)).optional(),
});

export const skillRanksSchema = z.partialRecord(skillSchema, rankSchema);

export const loreSchema = z.object({
  id: z.string().min(1).max(40),
  name: shortText(40).min(1),
  rank: rankSchema,
});
export const loresSchema = z.array(loreSchema).max(20);

const rankOverrideValue = rankSchema.optional();
export const rankOverridesSchema = z.object({
  perception: rankOverrideValue,
  fortitude: rankOverrideValue,
  reflex: rankOverrideValue,
  will: rankOverrideValue,
  classDC: rankOverrideValue,
  spellcasting: rankOverrideValue,
  unarmored: rankOverrideValue,
  light: rankOverrideValue,
  medium: rankOverrideValue,
  heavy: rankOverrideValue,
  unarmed: rankOverrideValue,
  simple: rankOverrideValue,
  martial: rankOverrideValue,
  advanced: rankOverrideValue,
  tradition: z.enum(TRADITIONS).optional(),
});

export const conditionEntrySchema = z.object({
  id: idSchema,
  value: z.number().int().min(1).max(9).optional(),
  duration: z.number().int().min(1).max(100).optional(),
});
export const conditionsSchema = z.array(conditionEntrySchema).max(40);

export const weaponSchema = z.object({
  category: z.enum(WEAPON_CATEGORIES),
  group: shortText(30).default(''),
  damageDie: z.union([z.literal(4), z.literal(6), z.literal(8), z.literal(10), z.literal(12)]),
  damageType: z.enum(['B', 'P', 'S']),
  traits: z.array(shortText(30)).max(16).default([]),
  /** Range increment in feet; null for melee. */
  range: z.number().int().min(5).max(500).nullable().default(null),
  potency: z.number().int().min(0).max(3).default(0),
  striking: z.number().int().min(0).max(3).default(0),
  damageBonus: z.number().int().min(-20).max(40).default(0),
});

export const armorSchema = z.object({
  category: z.enum(['light', 'medium', 'heavy']),
  acBonus: z.number().int().min(0).max(10),
  dexCap: z.number().int().min(0).max(10).nullable().default(null),
  checkPenalty: z.number().int().min(-10).max(0).default(0),
  speedPenalty: z.number().int().min(-30).max(0).default(0),
  strength: z.number().int().min(0).max(30).nullable().default(null),
  potency: z.number().int().min(0).max(3).default(0),
});

export const shieldSchema = z.object({
  acBonus: z.number().int().min(0).max(5).default(2),
  hardness: z.number().int().min(0).max(30).default(0),
  hpMax: z.number().int().min(0).max(999).default(0),
  hp: z.number().int().min(0).max(999).default(0),
});

export const ITEM_KINDS = ['weapon', 'armor', 'shield', 'gear', 'consumable', 'treasure'] as const;

export const inventoryItemSchema = z.object({
  id: z.string().min(1).max(40),
  name: shortText(60).min(1),
  quantity: z.number().int().min(0).max(9999).default(1),
  /** Bulk per unit: 0 negligible, 0.1 light (L), 1+ bulk. */
  bulk: z.number().min(0).max(100).default(0),
  worn: z.boolean().default(false),
  invested: z.boolean().default(false),
  kind: z.enum(ITEM_KINDS).default('gear'),
  notes: shortText(500).optional(),
  weapon: weaponSchema.optional(),
  armor: armorSchema.optional(),
  shield: shieldSchema.optional(),
  /** Compendium id when added from the list. */
  ref: z.string().max(80).optional(),
});
export const inventorySchema = z.array(inventoryItemSchema).max(300);

export const FEAT_TYPES = ['ancestry', 'class', 'skill', 'general', 'archetype', 'bonus'] as const;
export const featSchema = z.object({
  id: z.string().min(1).max(40),
  name: shortText(60).min(1),
  type: z.enum(FEAT_TYPES),
  level: z.number().int().min(1).max(20),
  notes: shortText(1000).default(''),
  /** Catalogue id when picked from the feat list. */
  ref: z.string().max(80).optional(),
});
export const featsSchema = z.array(featSchema).max(120);

export const ACTION_COSTS = ['1', '2', '3', 'free', 'reaction', 'passive'] as const;
export const actionSchema = z.object({
  id: z.string().min(1).max(40),
  name: shortText(60).min(1),
  cost: z.enum(ACTION_COSTS),
  traits: z.array(shortText(30)).max(12).default([]),
  notes: shortText(1000).default(''),
});
export const actionsSchema = z.array(actionSchema).max(120);

export const spellSchema = z.object({
  id: z.string().min(1).max(40),
  name: shortText(60).min(1),
  /** 0 = cantrip. */
  rank: z.number().int().min(0).max(10),
  kind: z.enum(['spell', 'cantrip', 'focus']).default('spell'),
  actions: z.enum(['1', '2', '3', 'reaction', 'free', '1-3', 'long']).default('2'),
  prepared: z.boolean().default(false),
  notes: shortText(1000).default(''),
  /** Compendium id when picked from the list. */
  ref: z.string().max(80).optional(),
});
export const spellsSchema = z.array(spellSchema).max(200);

export const spellSlotsUsedSchema = z.record(
  z.string().regex(/^([1-9]|10)$/),
  z.number().int().min(0).max(9),
);

export const currencySchema = z.object({
  cp: z.number().int().min(0).max(999999).default(0),
  sp: z.number().int().min(0).max(999999).default(0),
  gp: z.number().int().min(0).max(999999).default(0),
  pp: z.number().int().min(0).max(999999).default(0),
});

export const detailsSchema = z.object({
  pronouns: shortText(30).optional(),
  age: shortText(30).optional(),
  deity: shortText(60).optional(),
  languages: z.array(shortText(30)).max(20).optional(),
  appearance: shortText(2000).optional(),
  personality: shortText(2000).optional(),
  backstory: shortText(6000).optional(),
  tradition: z.enum(TRADITIONS).optional(),
  /** Class options by group, e.g. { 'barbarian-instinct': 'fury-instinct' }. */
  options: z.record(z.string().max(40), z.string().max(40)).optional(),
  /** Created in free mode: the wizard did not enforce the rules. */
  freeMode: z.boolean().optional(),
  /** Highest level whose level-up choices are done (the GM may raise the level first). */
  choicesLevel: z.number().int().min(1).max(20).optional(),
});

export type InventoryItem = z.infer<typeof inventoryItemSchema>;
export type Weapon = z.infer<typeof weaponSchema>;
export type Armor = z.infer<typeof armorSchema>;
export type Shield = z.infer<typeof shieldSchema>;
export type Feat = z.infer<typeof featSchema>;
export type Action = z.infer<typeof actionSchema>;
export type Spell = z.infer<typeof spellSchema>;
export type Currency = z.infer<typeof currencySchema>;
export type Details = z.infer<typeof detailsSchema>;
export type Lore = z.infer<typeof loreSchema>;
export type ConditionEntry = z.infer<typeof conditionEntrySchema>;
export type RankOverrides = z.infer<typeof rankOverridesSchema>;
export type SkillRanks = z.infer<typeof skillRanksSchema>;

/** Lenient parse: invalid data becomes the fallback instead of throwing. */
export function parseOr<T>(schema: z.ZodType<T>, value: unknown, fallback: T): T {
  const result = schema.safeParse(value);
  return result.success ? result.data : fallback;
}

/** Lenient array parse: drops only the invalid elements. */
export function parseArray<T>(schema: z.ZodType<T>, value: unknown): T[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    const result = schema.safeParse(entry);
    return result.success ? [result.data] : [];
  });
}

// ---------------------------------------------------------------------------
// Form schemas (input validation)
// ---------------------------------------------------------------------------
export const characterNameSchema = z.string().trim().min(1, 'required').max(60, 'tooLong');
export const campaignNameSchema = z.string().trim().min(1, 'required').max(60, 'tooLong');
export const inviteCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-HJ-NP-Z2-9]{6}$/, 'inviteCode');
export const emailSchema = z.email('email');
export const passwordSchema = z.string().min(8, 'passwordShort').max(72, 'tooLong');
export const displayNameSchema = z.string().trim().min(1, 'required').max(40, 'tooLong');
