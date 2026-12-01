/**
 * Feat and equipment catalogues, generated from the Foundry VTT pf2e data by
 * scripts/import-pf2e.mjs. They are large (≈650 KB), so they are loaded on
 * demand with dynamic imports and stay out of the startup bundle.
 */
import type { InventoryItem } from '../schemas';
import type { Rarity, WeaponCategory } from '../types';
import { loadIndex } from '@/features/compendium/api';
import type { FeatRow, ItemRow } from '@/features/compendium/types';

import { ANCESTRIES, VERSATILE_HERITAGES } from './ancestries';
import { CLASSES } from './classes';

export type FeatType = 'ancestry' | 'class' | 'skill' | 'general' | 'archetype';
export type ActionCost = '1' | '2' | '3' | 'reaction' | 'free' | null;

export interface CatalogFeat {
  id: string;
  name: string;
  level: number;
  type: FeatType;
  /** Ancestries, versatile heritages or classes that can take the feat. */
  owners: readonly string[];
  traits: readonly string[];
  actions: ActionCost;
  prereqs: readonly string[];
  rarity: Rarity;
}

export interface CatalogWeapon {
  id: string;
  level: number;
  name: string;
  category: WeaponCategory;
  group: string;
  die: 4 | 6 | 8 | 10 | 12;
  type: 'B' | 'P' | 'S';
  traits: readonly string[];
  range: number | null;
  hands: 1 | 2;
  /** Price in copper pieces. */
  price: number;
  bulk: number;
  rarity: Rarity;
}

export interface CatalogArmor {
  id: string;
  level: number;
  name: string;
  category: 'light' | 'medium' | 'heavy';
  ac: number;
  dexCap: number | null;
  checkPenalty: number;
  speedPenalty: number;
  /** Strength score that removes the penalties. */
  strength: number | null;
  group: string;
  traits: readonly string[];
  price: number;
  bulk: number;
  rarity: Rarity;
}

export interface CatalogShield {
  id: string;
  level: number;
  name: string;
  ac: number;
  hardness: number;
  hp: number;
  speedPenalty: number;
  price: number;
  bulk: number;
  rarity: Rarity;
}

export interface CatalogGear {
  id: string;
  name: string;
  kind: 'gear' | 'consumable';
  level: number;
  price: number;
  bulk: number;
  rarity: Rarity;
}

export interface EquipmentCatalog {
  weapons: readonly CatalogWeapon[];
  armor: readonly CatalogArmor[];
  shields: readonly CatalogShield[];
  gear: readonly CatalogGear[];
}

export type EquipmentKind = keyof EquipmentCatalog;
export type CatalogItem = CatalogWeapon | CatalogArmor | CatalogShield | CatalogGear;

let feats: Promise<readonly CatalogFeat[]> | null = null;
let equipment: Promise<EquipmentCatalog> | null = null;

const OWNERS = new Set<string>([
  ...ANCESTRIES.map((a) => a.id),
  ...VERSATILE_HERITAGES.map((h) => h.id),
  ...CLASSES.map((c) => c.id),
]);
const ACTION_COSTS = new Set(['1', '2', '3', 'reaction', 'free']);

export function featFromRow(row: FeatRow): CatalogFeat | null {
  const traits = row.t ?? [];
  const type: FeatType | null =
    row.ty === 'class' && traits.includes('archetype')
      ? 'archetype'
      : row.ty === 'ancestry' || row.ty === 'class' || row.ty === 'skill' || row.ty === 'general'
        ? row.ty
        : null;
  if (!type) return null;
  const owners = type === 'ancestry' || type === 'class' ? traits.filter((t) => OWNERS.has(t)) : [];
  return {
    id: row.id,
    name: row.n,
    level: row.l,
    type,
    owners,
    traits: traits.filter((t) => !owners.includes(t)),
    actions: row.a && ACTION_COSTS.has(row.a) ? (row.a as ActionCost) : null,
    prereqs: row.pr ?? [],
    rarity: row.r ?? 'common',
  };
}

/** Feats from the compendium, shaped for the pickers. */
export function loadFeats(): Promise<readonly CatalogFeat[]> {
  feats ??= loadIndex('feats').then((rows) => rows.flatMap((r) => featFromRow(r) ?? []));
  feats.catch(() => (feats = null));
  return feats;
}

const DIES = new Set([4, 6, 8, 10, 12]);
const WEAPON_CATEGORIES = new Set(['unarmed', 'simple', 'martial', 'advanced']);

export function equipmentFromRows(rows: readonly ItemRow[]): EquipmentCatalog {
  const weapons: CatalogWeapon[] = [];
  const armor: CatalogArmor[] = [];
  const shields: CatalogShield[] = [];
  const gear: CatalogGear[] = [];
  for (const r of rows) {
    const common = {
      id: r.id,
      name: r.n,
      level: r.l,
      price: r.p ?? 0,
      bulk: r.b ?? 0,
      rarity: r.r ?? 'common',
    };
    if (r.ty === 'weapon' && r.w) {
      const die = r.w.die ?? 0;
      const type = r.w.dt;
      if (!DIES.has(die) || (type !== 'B' && type !== 'P' && type !== 'S') || !WEAPON_CATEGORIES.has(r.w.c))
        continue;
      weapons.push({
        ...common,
        category: r.w.c as WeaponCategory,
        group: r.w.g ?? '',
        die: die as CatalogWeapon['die'],
        type,
        traits: r.t ?? [],
        range: r.w.rg ?? null,
        hands: r.w.h === 2 ? 2 : 1,
      });
    } else if (r.ty === 'armor' && r.ar) {
      if (r.ar.c !== 'light' && r.ar.c !== 'medium' && r.ar.c !== 'heavy') continue;
      armor.push({
        ...common,
        category: r.ar.c,
        ac: r.ar.ac,
        dexCap: r.ar.dx ?? null,
        checkPenalty: r.ar.cp ?? 0,
        speedPenalty: r.ar.sp ?? 0,
        strength: r.ar.st ?? null,
        group: r.ar.g ?? '',
        traits: r.t ?? [],
      });
    } else if (r.ty === 'shield' && r.sh) {
      shields.push({ ...common, ac: r.sh.ac, hardness: r.sh.hd, hp: r.sh.hp, speedPenalty: r.sh.sp ?? 0 });
    } else if (r.ty !== 'weapon' && r.ty !== 'armor' && r.ty !== 'shield') {
      gear.push({ ...common, kind: r.ty === 'consumable' || r.ty === 'ammo' ? 'consumable' : 'gear' });
    }
  }
  return { weapons, armor, shields, gear };
}

/** Every item in the compendium, split the way the inventory needs it. */
export function loadEquipment(): Promise<EquipmentCatalog> {
  equipment ??= loadIndex('items').then(equipmentFromRows);
  equipment.catch(() => (equipment = null));
  return equipment;
}

/** Archives of Nethys search for a catalogue entry (rules text lives there). */
export const aonSearchUrl = (name: string): string =>
  `https://2e.aonprd.com/Search.aspx?q=${encodeURIComponent(name)}`;

/** "1 gp 5 sp" style price from copper pieces. */
export function formatPrice(cp: number): { gp: number; sp: number; cp: number } {
  return { gp: Math.floor(cp / 100), sp: Math.floor((cp % 100) / 10), cp: cp % 10 };
}

/** Builds an inventory entry from a catalogue item. */
export function inventoryFromCatalog(
  kind: EquipmentKind,
  item: CatalogItem,
  id: string,
  quantity = 1,
): InventoryItem {
  const base = {
    id,
    ref: item.id,
    name: item.name.slice(0, 60),
    quantity,
    bulk: item.bulk,
    worn: false,
    invested: false,
  };
  switch (kind) {
    case 'weapons': {
      const w = item as CatalogWeapon;
      return {
        ...base,
        kind: 'weapon',
        weapon: {
          category: w.category,
          group: w.group.slice(0, 30),
          damageDie: w.die,
          damageType: w.type,
          traits: [...w.traits, ...(w.hands === 2 ? ['two-hand'] : [])]
            .map((x) => x.slice(0, 30))
            .slice(0, 16),
          range: w.range,
          potency: 0,
          striking: 0,
          damageBonus: 0,
        },
      };
    }
    case 'armor': {
      const a = item as CatalogArmor;
      return {
        ...base,
        kind: 'armor',
        worn: true,
        armor: {
          category: a.category,
          acBonus: a.ac,
          dexCap: a.dexCap,
          checkPenalty: a.checkPenalty,
          speedPenalty: a.speedPenalty,
          strength: a.strength,
          potency: 0,
        },
      };
    }
    case 'shields': {
      const s = item as CatalogShield;
      return {
        ...base,
        kind: 'shield',
        worn: true,
        shield: { acBonus: s.ac, hardness: s.hardness, hpMax: s.hp, hp: s.hp },
      };
    }
    default: {
      const g = item as CatalogGear;
      return { ...base, kind: g.kind };
    }
  }
}
