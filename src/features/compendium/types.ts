/**
 * Shapes of the compendium files built by scripts/build-compendium.mjs.
 * Keys are short to keep the downloads small; see that script for meanings.
 */
import type { Rarity } from '@/rules/types';

export const COMPENDIUM_KINDS = [
  'creatures',
  'spells',
  'feats',
  'items',
  'ancestries',
  'heritages',
  'backgrounds',
  'deities',
  'actions',
] as const;
export type CompendiumKind = (typeof COMPENDIUM_KINDS)[number];

export const isCompendiumKind = (k: string): k is CompendiumKind =>
  (COMPENDIUM_KINDS as readonly string[]).includes(k);

interface Base {
  id: string;
  /** Name (English, as published). */
  n: string;
  r?: Rarity;
  /** Traits. */
  t?: string[];
  /** Source book. */
  src?: string;
  /** Shard number holding the full entry. */
  s: number;
}

export interface CreatureRow extends Base {
  l: number;
  z: string;
  hp: number;
  ac: number;
}
export interface SpellRow extends Base {
  l: number;
  /** Cantrip / focus / ritual flags. */
  c?: 1;
  f?: 1;
  ri?: 1;
  tr?: string[];
  /** Casting time: "1"-"3", "reaction", "free", "1 minute"… */
  a?: string;
}
export interface FeatRow extends Base {
  l: number;
  ty?: string;
  a?: string;
  pr?: string[];
}
export interface ItemRow extends Base {
  l: number;
  ty: string;
  /** Price in cp. */
  p?: number;
  b?: number;
  w?: { c: string; g?: string; die?: number; dc?: number; dt?: string; rg?: number; h?: number };
  ar?: { c: string; ac: number; dx?: number; cp?: number; sp?: number; st?: number; g?: string };
  sh?: { ac: number; hd: number; hp: number; sp?: number };
}
export interface AncestryRow extends Base {
  hp?: number;
  z?: string;
  sp?: number;
}
export interface HeritageRow extends Base {
  /** Ancestry id, or 'versatile'. */
  an?: string;
}
export interface DeityRow extends Base {
  cat?: string;
}
export interface ActionRow extends Base {
  a?: string;
  cat?: string;
}

export interface RowByKind {
  creatures: CreatureRow;
  spells: SpellRow;
  feats: FeatRow;
  items: ItemRow;
  ancestries: AncestryRow;
  heritages: HeritageRow;
  backgrounds: Base;
  deities: DeityRow;
  actions: ActionRow;
}
export type AnyRow = RowByKind[CompendiumKind];

export interface CreatureStrike {
  n: string;
  b: number;
  r?: 1;
  ri?: number;
  t?: string[];
  d?: string;
}
export interface CreatureAbility {
  n: string;
  a?: string;
  t?: string[];
  c?: string;
  md?: string;
}
export interface CreatureCasting {
  n: string;
  dc?: number;
  atk?: number;
  trad?: string;
  kind?: string;
  spells?: { n: string; r: number; c?: boolean; id?: string }[];
}

export interface CreatureEntry extends CreatureRow {
  md?: string;
  per: number;
  sen?: string[];
  perd?: string;
  lang?: string[];
  sk?: { n: string; v: number }[];
  ab: number[];
  gear?: string[];
  acd?: string;
  sv: number[];
  svd?: string;
  hpd?: string;
  imm?: string[];
  weak?: string[];
  res?: string[];
  sp?: string;
  st?: CreatureStrike[];
  act?: CreatureAbility[];
  cast?: CreatureCasting[];
}
export interface SpellEntry extends SpellRow {
  rng?: string;
  area?: string;
  tgt?: string;
  dur?: string;
  def?: string;
  cost?: string;
  req?: string;
  md?: string;
}
export interface FeatEntry extends FeatRow {
  freq?: string;
  md?: string;
}
export interface ItemEntry extends ItemRow {
  use?: string;
  md?: string;
}
export interface DeityEntry extends DeityRow {
  md?: string;
  font?: string[];
  san?: string[];
  dom?: string[];
  alt?: string[];
  sk?: string[];
  wp?: string[];
  attr?: string[];
  sp?: { r: number; n?: string; id?: string }[];
}
export interface GenericEntry extends Base {
  md?: string;
  [key: string]: unknown;
}

export interface EntryByKind {
  creatures: CreatureEntry;
  spells: SpellEntry;
  feats: FeatEntry;
  items: ItemEntry;
  ancestries: AncestryRow & { md?: string };
  heritages: HeritageRow & { md?: string };
  backgrounds: GenericEntry;
  deities: DeityEntry;
  actions: ActionRow & { md?: string };
}
