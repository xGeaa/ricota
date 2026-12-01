/**
 * Every derived number on the sheet is computed here from the stored build
 * and live state. Nothing in this file is persisted.
 */
import { abilityModifiers, computeAbilityScores, type AbilityScores } from './abilities';
import type { Character } from './character';
import { ancestryById, type AncestryData } from './data/ancestries';
import { backgroundById, type BackgroundData } from './data/backgrounds';
import { effectiveClass } from './data/classOptions';
import { classById, type ClassData } from './data/classes';
import { conditionById } from './data/conditions';
import { SKILL_ABILITY } from './data/skills';
import {
  applicableModifiers,
  sumModifiers,
  type AppliedModifier,
  type Modifier,
  type Selector,
} from './modifiers';
import { proficiencyBonus, rankAt } from './proficiency';
import type { Armor, InventoryItem, Weapon } from './schemas';
import { classSpellSlots } from './spells';
import {
  SAVES,
  SKILLS,
  type Ability,
  type ArmorCategory,
  type Rank,
  type SaveId,
  type SkillId,
  type Tradition,
  type WeaponCategory,
} from './types';

export interface Statistic {
  total: number;
  rank: Rank;
  /** Value before condition/situational modifiers. */
  base: number;
  ability: Ability | null;
  abilityMod: number;
  proficiency: number;
  item: number;
  modifiers: AppliedModifier[];
}

export interface DcStatistic extends Statistic {
  /** For DCs: 10 + total. */
  dc: number;
}

export interface StrikeData {
  itemId: string;
  name: string;
  category: WeaponCategory;
  ability: Ability;
  ranged: boolean;
  /** Attack bonus for the 1st, 2nd and 3rd attack (multiple attack penalty). */
  attacks: [number, number, number];
  attack: Statistic;
  damageDice: number;
  damageDie: number;
  damageBonus: number;
  damageType: Weapon['damageType'];
  traits: string[];
  /** "2d8+4 S" */
  damageLabel: string;
}

export interface BulkInfo {
  /** Total bulk with light items summed (10 L = 1 bulk), rounded down. */
  total: number;
  light: number;
  encumberedAt: number;
  max: number;
  encumbered: boolean;
  overMax: boolean;
}

export interface ActiveCondition {
  id: string;
  value?: number;
  duration?: number;
  /** True when it is only present because another condition implies it. */
  implied: boolean;
}

export interface DerivedSheet {
  ancestry?: AncestryData;
  background?: BackgroundData;
  classData?: ClassData;
  level: number;
  scores: AbilityScores;
  mods: AbilityScores;
  hp: { max: number; current: number; temp: number; ratio: number };
  dyingMax: number;
  ac: Statistic & { armorName: string | null; shieldBonus: number };
  perception: Statistic;
  saves: Record<SaveId, Statistic>;
  skills: Record<SkillId, Statistic>;
  lores: (Statistic & { id: string; name: string })[];
  classDC: DcStatistic;
  spellcasting: {
    tradition: Tradition | null;
    ability: Ability;
    attack: Statistic;
    dc: DcStatistic;
    slots: Record<number, number>;
    kind: 'prepared' | 'spontaneous' | 'focus';
  } | null;
  strikes: StrikeData[];
  speed: number;
  bulk: BulkInfo;
  conditions: ActiveCondition[];
  /** Change to the number of actions per turn from conditions. */
  actionDelta: number;
  investedCount: number;
  ranks: {
    weapons: Record<WeaponCategory, Rank>;
    armor: Record<ArmorCategory, Rank>;
  };
}

const ABILITY_SELECTOR = (a: Ability): Selector => `${a}-based`;

/** Expands implied conditions and turns the active set into modifiers. */
export function resolveConditions(
  entries: Character['conditions'],
  extra: ActiveCondition[] = [],
): {
  active: ActiveCondition[];
  modifiers: Modifier[];
  actionDelta: number;
  speedZero: boolean;
  speedPenalty: number;
} {
  const active = new Map<string, ActiveCondition>();
  const queue: ActiveCondition[] = [...entries.map((e) => ({ ...e, implied: false })), ...extra];

  while (queue.length) {
    const next = queue.shift();
    if (!next) break;
    const existing = active.get(next.id);
    if (existing) {
      if ((next.value ?? 0) > (existing.value ?? 0)) existing.value = next.value;
      if (!next.implied) existing.implied = false;
      continue;
    }
    active.set(next.id, { ...next });
    for (const implied of conditionById(next.id)?.implies ?? []) {
      const def = conditionById(implied);
      queue.push({ id: implied, value: def?.valued ? 1 : undefined, implied: true });
    }
  }

  const modifiers: Modifier[] = [];
  let actionDelta = 0;
  let speedZero = false;
  let speedPenalty = 0;
  for (const c of active.values()) {
    const def = conditionById(c.id);
    if (!def) continue;
    const value = c.value ?? 1;
    for (const effect of def.effects) {
      modifiers.push({
        source: c.id,
        type: effect.type,
        value: effect.amount === 'value' ? -value : effect.amount,
        selectors: effect.selectors,
      });
    }
    if (def.actions === 'value') actionDelta += value;
    else if (def.actions === '-value') actionDelta -= value;
    else if (typeof def.actions === 'number') actionDelta += def.actions;
    if (def.speed === 'zero') speedZero = true;
    else if (typeof def.speed === 'number') speedPenalty += def.speed;
  }
  return { active: [...active.values()], modifiers, actionDelta, speedZero, speedPenalty };
}

const bulkOf = (item: InventoryItem): number => item.bulk * item.quantity;

export function computeBulk(
  inventory: InventoryItem[],
  currency: Character['currency'],
  strMod: number,
): BulkInfo {
  let bulk = 0;
  let light = 0;
  for (const item of inventory) {
    const b = bulkOf(item);
    if (item.bulk > 0 && item.bulk < 1) light += Math.round(b * 10);
    else bulk += b;
  }
  const coins = currency.cp + currency.sp + currency.gp + currency.pp;
  bulk += Math.floor(coins / 1000);
  const total = Math.floor(bulk + light / 10);
  const encumberedAt = 5 + strMod;
  const max = 10 + strMod;
  return {
    total,
    light: light % 10,
    encumberedAt,
    max,
    encumbered: total > encumberedAt,
    overMax: total > max,
  };
}

const wornArmor = (inventory: InventoryItem[]): (InventoryItem & { armor: Armor }) | undefined =>
  inventory.find((i): i is InventoryItem & { armor: Armor } => i.kind === 'armor' && i.worn && !!i.armor);

const wornShield = (inventory: InventoryItem[]) =>
  inventory.find((i) => i.kind === 'shield' && i.worn && !!i.shield);

interface BuildContext {
  level: number;
  mods: AbilityScores;
  modifiers: Modifier[];
}

function statistic(
  ctx: BuildContext,
  rank: Rank,
  ability: Ability | null,
  selectors: Selector[],
  item = 0,
): Statistic {
  const abilityMod = ability ? ctx.mods[ability] : 0;
  const proficiency = proficiencyBonus(rank, ctx.level);
  const base = abilityMod + proficiency + item;
  const allSelectors = ability ? [...selectors, ABILITY_SELECTOR(ability)] : selectors;
  const modifiers = applicableModifiers(allSelectors, ctx.modifiers);
  return {
    total: base + sumModifiers(modifiers),
    base,
    rank,
    ability,
    abilityMod,
    proficiency,
    item,
    modifiers,
  };
}

const withDc = (s: Statistic): DcStatistic => ({ ...s, dc: 10 + s.total });

const traitValue = (traits: string[], name: string): number | null => {
  const hit = traits.find((t) => t.toLowerCase().startsWith(`${name}-`));
  if (!hit) return null;
  const n = parseInt(hit.slice(name.length + 1).replace(/^d/, ''), 10);
  return Number.isFinite(n) ? n : null;
};
const hasTrait = (traits: string[], name: string): boolean => traits.some((t) => t.toLowerCase() === name);

const FIST: InventoryItem & { weapon: Weapon } = {
  id: 'fist',
  name: 'fist',
  quantity: 1,
  bulk: 0,
  worn: false,
  invested: false,
  kind: 'weapon',
  weapon: {
    category: 'unarmed',
    group: 'brawling',
    damageDie: 4,
    damageType: 'B',
    traits: ['agile', 'finesse', 'nonlethal', 'unarmed'],
    range: null,
    potency: 0,
    striking: 0,
    damageBonus: 0,
  },
};

function buildStrike(
  ctx: BuildContext,
  item: InventoryItem & { weapon: Weapon },
  weaponRanks: Record<WeaponCategory, Rank>,
): StrikeData {
  const w = item.weapon;
  const thrown = traitValue(w.traits, 'thrown') !== null || hasTrait(w.traits, 'thrown');
  const ranged = w.range !== null && !thrown;
  const finesse = hasTrait(w.traits, 'finesse');
  const ability: Ability = ranged ? 'dex' : finesse && ctx.mods.dex > ctx.mods.str ? 'dex' : 'str';
  const attack = statistic(ctx, weaponRanks[w.category], ability, ['attack', 'all'], w.potency);
  const agile = hasTrait(w.traits, 'agile');
  const map = agile ? 4 : 5;

  const str = ctx.mods.str;
  let abilityDamage = 0;
  if (!ranged || thrown) abilityDamage = str;
  else if (hasTrait(w.traits, 'propulsive')) abilityDamage = str > 0 ? Math.floor(str / 2) : str;
  const damageMods = applicableModifiers(
    abilityDamage !== 0 ? ['damage', 'str-based'] : ['damage'],
    ctx.modifiers.filter((m) => m.selectors.includes('str-based') || m.selectors.includes('damage')),
  );
  const damageBonus = abilityDamage + w.damageBonus + sumModifiers(damageMods);
  const dice = 1 + w.striking;
  const bonusLabel = damageBonus === 0 ? '' : damageBonus > 0 ? `+${damageBonus}` : `${damageBonus}`;

  return {
    itemId: item.id,
    name: item.name,
    category: w.category,
    ability,
    ranged,
    attacks: [attack.total, attack.total - map, attack.total - map * 2],
    attack,
    damageDice: dice,
    damageDie: w.damageDie,
    damageBonus,
    damageType: w.damageType,
    traits: w.traits,
    damageLabel: `${dice}d${w.damageDie}${bonusLabel} ${w.damageType}`,
  };
}

export function computeSheet(character: Character): DerivedSheet {
  const ancestry = ancestryById(character.ancestryId);
  const background = backgroundById(character.backgroundId);
  const classData = effectiveClass(classById(character.classId), character.details.options);
  const level = character.level;
  const overrides = character.rankOverrides;

  const scores = computeAbilityScores({
    ancestry,
    background,
    classData,
    keyAbility: character.keyAbility,
    boosts: character.boosts,
    level,
  });
  const mods = abilityModifiers(scores);

  // Encumbrance is itself a condition source, so compute bulk first.
  const bulk = computeBulk(character.inventory, character.currency, mods.str);
  const resolved = resolveConditions(
    character.conditions,
    bulk.encumbered ? [{ id: 'encumbered', implied: true }] : [],
  );

  // Armor: check penalty applies to Str/Dex skills unless strength is met.
  const armorItem = wornArmor(character.inventory);
  const armor = armorItem?.armor;
  const meetsStrength = !armor?.strength || scores.str >= armor.strength;
  const armorModifiers: Modifier[] = [];
  if (armor && !meetsStrength && armor.checkPenalty < 0) {
    armorModifiers.push({
      source: 'armor-check',
      type: 'untyped',
      value: armor.checkPenalty,
      selectors: ['str-skill', 'dex-skill'],
    });
  }
  const ctx: BuildContext = { level, mods, modifiers: [...resolved.modifiers, ...armorModifiers] };

  const ov = <K extends keyof typeof overrides>(key: K, fallback: Rank): Rank => {
    const v = overrides[key];
    return typeof v === 'number' ? (v as Rank) : fallback;
  };

  const weaponRanks: Record<WeaponCategory, Rank> = {
    unarmed: ov('unarmed', classData ? rankAt(classData.weapons.unarmed, level) : 1),
    simple: ov('simple', classData ? rankAt(classData.weapons.simple, level) : 0),
    martial: ov('martial', classData ? rankAt(classData.weapons.martial, level) : 0),
    advanced: ov('advanced', classData ? rankAt(classData.weapons.advanced, level) : 0),
  };
  const armorRanks: Record<ArmorCategory, Rank> = {
    unarmored: ov('unarmored', classData ? rankAt(classData.armor.unarmored, level) : 1),
    light: ov('light', classData ? rankAt(classData.armor.light, level) : 0),
    medium: ov('medium', classData ? rankAt(classData.armor.medium, level) : 0),
    heavy: ov('heavy', classData ? rankAt(classData.armor.heavy, level) : 0),
  };

  // --- HP ---------------------------------------------------------------
  const drained = resolved.active.find((c) => c.id === 'drained')?.value ?? 0;
  const baseHp = (ancestry?.hp ?? 0) + ((classData?.hp ?? 0) + mods.con) * level + character.hpMaxBonus;
  const hpMax = Math.max(1, baseHp - drained * level);
  const doomed = resolved.active.find((c) => c.id === 'doomed')?.value ?? 0;

  // --- AC -----------------------------------------------------------------
  const armorRank = armor ? armorRanks[armor.category] : armorRanks.unarmored;
  const dexForAc = armor && armor.dexCap !== null ? Math.min(mods.dex, armor.dexCap) : mods.dex;
  const shield = wornShield(character.inventory);
  const shieldBonus = character.shieldRaised && shield?.shield ? shield.shield.acBonus : 0;
  const acItem = (armor?.acBonus ?? 0) + (armor?.potency ?? 0);
  const acProf = proficiencyBonus(armorRank, level);
  const acSituational: Modifier[] = shieldBonus
    ? [{ source: 'shield', type: 'circumstance', value: shieldBonus, selectors: ['ac'] }]
    : [];
  const acMods = applicableModifiers(['ac', 'all', 'dex-based'], [...ctx.modifiers, ...acSituational]);
  const acBase = 10 + dexForAc + acProf + acItem;
  const ac = {
    total: acBase + sumModifiers(acMods),
    base: acBase,
    rank: armorRank,
    ability: 'dex' as Ability,
    abilityMod: dexForAc,
    proficiency: acProf,
    item: acItem,
    modifiers: acMods,
    armorName: armorItem?.name ?? null,
    shieldBonus,
  };

  // --- Perception & saves -----------------------------------------------------
  const perception = statistic(
    ctx,
    ov('perception', classData ? rankAt(classData.perception, level) : 0),
    'wis',
    ['perception', 'all'],
  );
  const saveAbility: Record<SaveId, Ability> = { fortitude: 'con', reflex: 'dex', will: 'wis' };
  const saves = Object.fromEntries(
    SAVES.map((save) => [
      save,
      statistic(ctx, ov(save, classData ? rankAt(classData.saves[save], level) : 0), saveAbility[save], [
        save,
        'saving-throw',
        'all',
      ]),
    ]),
  ) as Record<SaveId, Statistic>;

  // --- Skills ------------------------------------------------------------------
  const skillSelectors = (ability: Ability): Selector[] => {
    const s: Selector[] = ['skill-check', 'all'];
    if (ability === 'str') s.push('str-skill');
    if (ability === 'dex') s.push('dex-skill');
    return s;
  };
  const skills = Object.fromEntries(
    SKILLS.map((skill) => {
      const ability = SKILL_ABILITY[skill];
      const rank = (character.skillRanks[skill] ?? 0) as Rank;
      return [skill, statistic(ctx, rank, ability, skillSelectors(ability))];
    }),
  ) as Record<SkillId, Statistic>;
  const lores = character.lores.map((lore) => ({
    ...statistic(ctx, lore.rank as Rank, 'int', ['skill-check', 'all']),
    id: lore.id,
    name: lore.name,
  }));

  // --- Class DC & spellcasting ----------------------------------------------
  const classDC = withDc(
    statistic(ctx, ov('classDC', classData ? rankAt(classData.classDC, level) : 1), character.keyAbility, [
      'class-dc',
      'all',
    ]),
  );

  let spellcasting: DerivedSheet['spellcasting'] = null;
  if (classData?.spellcasting) {
    const sc = classData.spellcasting;
    const rank = ov('spellcasting', rankAt(sc.progression, level));
    const ability = character.keyAbility;
    const tradition =
      overrides.tradition ?? character.details.tradition ?? (sc.tradition === 'choice' ? null : sc.tradition);
    spellcasting = {
      tradition,
      ability,
      attack: statistic(ctx, rank, ability, ['spell-attack', 'attack', 'all']),
      dc: withDc(statistic(ctx, rank, ability, ['spell-dc', 'all'])),
      slots: classSpellSlots(classData, level),
      kind: sc.kind,
    };
  }

  // --- Strikes -------------------------------------------------------------------
  const weapons = character.inventory.filter(
    (i): i is InventoryItem & { weapon: Weapon } => i.kind === 'weapon' && !!i.weapon,
  );
  const strikes = [...weapons, FIST].map((w) => buildStrike(ctx, w, weaponRanks));

  // --- Speed -----------------------------------------------------------------------
  let speed = ancestry?.speed ?? 25;
  if (armor && armor.speedPenalty < 0)
    speed += meetsStrength ? Math.min(0, armor.speedPenalty + 5) : armor.speedPenalty;
  speed += resolved.speedPenalty;
  if (resolved.speedZero) speed = 0;
  speed = Math.max(0, speed);

  return {
    ancestry,
    background,
    classData,
    level,
    scores,
    mods,
    hp: {
      max: hpMax,
      current: character.hpCurrent,
      temp: character.hpTemp,
      ratio: Math.min(1, character.hpCurrent / hpMax),
    },
    dyingMax: Math.max(1, 4 - doomed),
    ac,
    perception,
    saves,
    skills,
    lores,
    classDC,
    spellcasting,
    strikes,
    speed,
    bulk,
    conditions: resolved.active,
    actionDelta: resolved.actionDelta,
    investedCount: character.inventory.filter((i) => i.invested).length,
    ranks: { weapons: weaponRanks, armor: armorRanks },
  };
}

/** "+5" / "−1" with a real minus sign. */
export const formatBonus = (n: number): string => (n >= 0 ? `+${n}` : `−${Math.abs(n)}`);
