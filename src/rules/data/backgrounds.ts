/**
 * Backgrounds, generated from the Foundry VTT pf2e data by
 * scripts/import-pf2e.mjs. Each grants a boost from a short list plus a free
 * boost, usually one trained skill and one Lore. Some backgrounds let the
 * player choose the skill or Lore; those come with empty lists and the wizard
 * lets the player pick.
 */
import type { Ability, Rarity, SkillId } from '../types';
import backgroundRows from './pf2e/backgrounds.json';

export interface BackgroundLore {
  /** Translation key under rules.lores, e.g. 'scribing'. */
  id: string;
  /** English name from the data, e.g. 'Scribing Lore'. */
  name: string;
}

export interface BackgroundData {
  id: string;
  name: string;
  /** The first boost is chosen from this list. */
  boosts: readonly Ability[];
  skills: readonly SkillId[];
  lores: readonly BackgroundLore[];
  /** Skill feats granted by name (usually one). */
  feats: readonly string[];
  rarity: Rarity;
  source: string;
}

export const BACKGROUNDS = backgroundRows as readonly BackgroundData[];

const index = new Map(BACKGROUNDS.map((b) => [b.id, b]));

export const backgroundById = (id: string | null | undefined): BackgroundData | undefined =>
  id ? index.get(id) : undefined;
