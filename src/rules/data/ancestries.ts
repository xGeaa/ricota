/**
 * Ancestries from the core player rules. Names and short descriptions live in
 * the i18n files (rules.ancestries.<id>, rules.heritages.<id>) so the tables
 * stay language-neutral. To add one: append an entry here and its strings in
 * src/i18n/locales/{es,en}.json.
 */
import type { Ability, Size, Vision } from '../types';

export interface AncestryData {
  id: string;
  hp: number;
  size: Size;
  speed: number;
  /** Fixed boosts plus 'free' slots. */
  boosts: readonly (Ability | 'free')[];
  flaws: readonly Ability[];
  vision: Vision;
  heritages: readonly string[];
  /** Archives of Nethys search term. */
  aon: string;
}

export const ANCESTRIES: readonly AncestryData[] = [
  {
    id: 'human',
    hp: 8,
    size: 'medium',
    speed: 25,
    boosts: ['free', 'free'],
    flaws: [],
    vision: 'normal',
    heritages: ['versatile-human', 'skilled-human', 'aiuvarin', 'dromaar'],
    aon: 'Human',
  },
  {
    id: 'dwarf',
    hp: 10,
    size: 'medium',
    speed: 20,
    boosts: ['con', 'wis', 'free'],
    flaws: ['cha'],
    vision: 'darkvision',
    heritages: [
      'rock-dwarf',
      'forge-dwarf',
      'strong-blooded-dwarf',
      'death-warden-dwarf',
      'ancient-blooded-dwarf',
    ],
    aon: 'Dwarf',
  },
  {
    id: 'elf',
    hp: 6,
    size: 'medium',
    speed: 30,
    boosts: ['dex', 'int', 'free'],
    flaws: ['con'],
    vision: 'low-light',
    heritages: ['woodland-elf', 'arctic-elf', 'cavern-elf', 'seer-elf', 'whisper-elf'],
    aon: 'Elf',
  },
  {
    id: 'gnome',
    hp: 8,
    size: 'small',
    speed: 25,
    boosts: ['con', 'cha', 'free'],
    flaws: ['str'],
    vision: 'low-light',
    heritages: ['sensate-gnome', 'umbral-gnome', 'fey-touched-gnome', 'chameleon-gnome', 'wellspring-gnome'],
    aon: 'Gnome',
  },
  {
    id: 'goblin',
    hp: 6,
    size: 'small',
    speed: 25,
    boosts: ['dex', 'cha', 'free'],
    flaws: ['wis'],
    vision: 'darkvision',
    heritages: [
      'unbreakable-goblin',
      'irongut-goblin',
      'razortooth-goblin',
      'charhide-goblin',
      'snow-goblin',
    ],
    aon: 'Goblin',
  },
  {
    id: 'halfling',
    hp: 6,
    size: 'small',
    speed: 25,
    boosts: ['dex', 'wis', 'free'],
    flaws: ['str'],
    vision: 'normal',
    heritages: [
      'gutsy-halfling',
      'hillock-halfling',
      'nomadic-halfling',
      'twilight-halfling',
      'wildwood-halfling',
    ],
    aon: 'Halfling',
  },
  {
    id: 'leshy',
    hp: 8,
    size: 'small',
    speed: 25,
    boosts: ['con', 'wis', 'free'],
    flaws: ['int'],
    vision: 'low-light',
    heritages: ['leaf-leshy', 'vine-leshy', 'fungus-leshy', 'gourd-leshy', 'cactus-leshy'],
    aon: 'Leshy',
  },
  {
    id: 'orc',
    hp: 10,
    size: 'medium',
    speed: 25,
    boosts: ['str', 'free'],
    flaws: [],
    vision: 'darkvision',
    heritages: ['badlands-orc', 'battle-ready-orc', 'deep-orc', 'hold-scarred-orc', 'winter-orc'],
    aon: 'Orc',
  },
];

export const ancestryById = (id: string | null | undefined): AncestryData | undefined =>
  ANCESTRIES.find((a) => a.id === id);
