/**
 * Feat and equipment catalogues, generated from the Foundry VTT pf2e data by
 * scripts/import-pf2e.mjs. They are large (≈650 KB), so they are loaded on
 * demand with dynamic imports and stay out of the startup bundle.
 */
import type { InventoryItem } from '../schemas';
import type { Rarity, WeaponCategory } from '../types';
import { importEquipment, importFeats } from './catalogSources';

export type FeatType = 'ancestry' | 'class' | 'skill' | 'general';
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

export function loadFeats(): Promise<readonly CatalogFeat[]> {
  feats ??= importFeats().then((m) => (m.default ?? m) as unknown as readonly CatalogFeat[]);
  return feats;
}

export function loadEquipment(): Promise<EquipmentCatalog> {
  equipment ??= importEquipment().then((m) => (m.default ?? m) as unknown as EquipmentCatalog);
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
