/**
 * Common backgrounds. Each grants a choice between two attribute boosts plus a
 * free boost, training in one skill and one Lore (rules.lores.<lore>).
 */
import type { Ability, SkillId } from '../types';

export interface BackgroundData {
  id: string;
  boosts: readonly [Ability, Ability];
  skill: SkillId;
  /** Lore id; translated via rules.lores.<lore>. */
  lore: string;
  aon: string;
}

export const BACKGROUNDS: readonly BackgroundData[] = [
  { id: 'acolyte', boosts: ['int', 'wis'], skill: 'religion', lore: 'scribing', aon: 'Acolyte' },
  { id: 'acrobat', boosts: ['str', 'dex'], skill: 'acrobatics', lore: 'circus', aon: 'Acrobat' },
  {
    id: 'animal-whisperer',
    boosts: ['wis', 'cha'],
    skill: 'nature',
    lore: 'terrain',
    aon: 'Animal Whisperer',
  },
  { id: 'artisan', boosts: ['str', 'int'], skill: 'crafting', lore: 'guild', aon: 'Artisan' },
  { id: 'artist', boosts: ['dex', 'cha'], skill: 'crafting', lore: 'art', aon: 'Artist' },
  { id: 'barkeep', boosts: ['con', 'cha'], skill: 'diplomacy', lore: 'alcohol', aon: 'Barkeep' },
  { id: 'criminal', boosts: ['dex', 'int'], skill: 'stealth', lore: 'underworld', aon: 'Criminal' },
  { id: 'entertainer', boosts: ['dex', 'cha'], skill: 'performance', lore: 'theater', aon: 'Entertainer' },
  { id: 'farmhand', boosts: ['con', 'wis'], skill: 'athletics', lore: 'farming', aon: 'Farmhand' },
  { id: 'field-medic', boosts: ['con', 'wis'], skill: 'medicine', lore: 'warfare', aon: 'Field Medic' },
  { id: 'guard', boosts: ['str', 'cha'], skill: 'intimidation', lore: 'legal', aon: 'Guard' },
  { id: 'hunter', boosts: ['dex', 'wis'], skill: 'survival', lore: 'tanning', aon: 'Hunter' },
  { id: 'merchant', boosts: ['int', 'cha'], skill: 'diplomacy', lore: 'mercantile', aon: 'Merchant' },
  { id: 'noble', boosts: ['int', 'cha'], skill: 'society', lore: 'genealogy', aon: 'Noble' },
  { id: 'sailor', boosts: ['str', 'dex'], skill: 'athletics', lore: 'sailing', aon: 'Sailor' },
  { id: 'scholar', boosts: ['int', 'wis'], skill: 'arcana', lore: 'academia', aon: 'Scholar' },
  { id: 'warrior', boosts: ['str', 'con'], skill: 'intimidation', lore: 'warfare', aon: 'Warrior' },
];

export const backgroundById = (id: string | null | undefined): BackgroundData | undefined =>
  BACKGROUNDS.find((b) => b.id === id);
