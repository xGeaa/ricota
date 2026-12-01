/**
 * Ancestries and heritages, generated from the Foundry VTT pf2e data by
 * scripts/import-pf2e.mjs (54 ancestries, common to rare, plus versatile
 * heritages that any ancestry can take).
 *
 * Names come in English from the data; translated names live in
 * rules.ancestries.<id>.name / rules.heritages.<id> and win when present.
 */
import type { Ability, Rarity, Size, Vision } from '../types';
import ancestryRows from './pf2e/ancestries.json';
import heritageRows from './pf2e/heritages.json';

export interface AncestryData {
  id: string;
  /** English name from the data, used when no translation exists. */
  name: string;
  hp: number;
  size: Size;
  speed: number;
  /** Fixed boosts plus 'free' slots. */
  boosts: readonly (Ability | 'free')[];
  flaws: readonly Ability[];
  vision: Vision;
  rarity: Rarity;
  traits: readonly string[];
  source: string;
  heritages: readonly string[];
}

export interface HeritageData {
  id: string;
  name: string;
  /** null for versatile heritages (changeling, nephilim, aiuvarin…). */
  ancestry: string | null;
  rarity: Rarity;
  source: string;
}

export const ANCESTRIES = ancestryRows as readonly AncestryData[];
export const HERITAGES = heritageRows as readonly HeritageData[];
export const VERSATILE_HERITAGES = HERITAGES.filter((h) => h.ancestry === null);

const ancestryIndex = new Map(ANCESTRIES.map((a) => [a.id, a]));
const heritageIndex = new Map(HERITAGES.map((h) => [h.id, h]));

export const ancestryById = (id: string | null | undefined): AncestryData | undefined =>
  id ? ancestryIndex.get(id) : undefined;

export const heritageById = (id: string | null | undefined): HeritageData | undefined =>
  id ? heritageIndex.get(id) : undefined;

/** The ancestry's own heritages (versatile ones are listed separately). */
export const heritagesFor = (ancestry: AncestryData): HeritageData[] =>
  ancestry.heritages.flatMap((id) => heritageIndex.get(id) ?? []);

export const RARITY_ORDER: Record<Rarity, number> = { common: 0, uncommon: 1, rare: 2, unique: 3 };
