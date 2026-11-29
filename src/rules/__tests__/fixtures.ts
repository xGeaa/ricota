import { emptyBoosts } from '../abilities';
import type { Character } from '../character';
import type { InventoryItem } from '../schemas';

export const battleAxe: InventoryItem = {
  id: 'axe',
  name: 'Battle axe',
  quantity: 1,
  bulk: 1,
  worn: false,
  invested: false,
  kind: 'weapon',
  weapon: {
    category: 'martial',
    group: 'axe',
    damageDie: 8,
    damageType: 'S',
    traits: ['sweep'],
    range: null,
    potency: 0,
    striking: 0,
    damageBonus: 0,
  },
};

export const chainMail: InventoryItem = {
  id: 'mail',
  name: 'Chain mail',
  quantity: 1,
  bulk: 2,
  worn: true,
  invested: false,
  kind: 'armor',
  armor: {
    category: 'medium',
    acBonus: 4,
    dexCap: 1,
    checkPenalty: -2,
    speedPenalty: -5,
    strength: 16,
    potency: 0,
  },
};

export const steelShield: InventoryItem = {
  id: 'shield',
  name: 'Steel shield',
  quantity: 1,
  bulk: 1,
  worn: true,
  invested: false,
  kind: 'shield',
  shield: { acBonus: 2, hardness: 5, hpMax: 20, hp: 20 },
};

const base: Character = {
  id: 'c1',
  ownerId: 'u1',
  name: 'Test',
  level: 1,
  experience: 0,
  ancestryId: 'human',
  heritageId: null,
  backgroundId: 'warrior',
  classId: 'fighter',
  keyAbility: 'str',
  boosts: emptyBoosts(),
  skillRanks: {},
  lores: [],
  rankOverrides: {},
  hpMaxBonus: 0,
  focusMax: 0,
  hpCurrent: 10,
  hpTemp: 0,
  dying: 0,
  wounded: 0,
  heroPoints: 1,
  focusPoints: 0,
  conditions: [],
  shieldRaised: false,
  spellSlotsUsed: {},
  spells: [],
  currency: { cp: 0, sp: 0, gp: 0, pp: 0 },
  inventory: [],
  feats: [],
  actions: [],
  details: {},
  notes: '',
  updatedAt: '2026-01-01T00:00:00Z',
};

/** Dwarf fighter 3: Str 18, Dex 12, Con 16, Int 10, Wis 14, Cha 8. */
export const brunhilda = (overrides: Partial<Character> = {}): Character => ({
  ...base,
  name: 'Brunhilda',
  level: 3,
  ancestryId: 'dwarf',
  heritageId: 'rock-dwarf',
  backgroundId: 'warrior',
  classId: 'fighter',
  keyAbility: 'str',
  boosts: {
    ancestryFree: ['str'],
    alternateAncestry: false,
    backgroundChoice: 'str',
    backgroundFree: 'con',
    free: ['str', 'dex', 'con', 'wis'],
    levels: {},
  },
  skillRanks: { athletics: 1, intimidation: 1, survival: 1, medicine: 1, religion: 1 },
  hpCurrent: 45,
  inventory: [battleAxe, chainMail, steelShield],
  ...overrides,
});

/** Elf wizard 3: Str 10, Dex 16, Con 10, Int 18, Wis 14, Cha 10. */
export const elandril = (overrides: Partial<Character> = {}): Character => ({
  ...base,
  name: 'Elandril',
  level: 3,
  ancestryId: 'elf',
  heritageId: 'woodland-elf',
  backgroundId: 'scholar',
  classId: 'wizard',
  keyAbility: 'int',
  boosts: {
    ancestryFree: ['wis'],
    alternateAncestry: false,
    backgroundChoice: 'int',
    backgroundFree: 'dex',
    free: ['int', 'dex', 'con', 'wis'],
    levels: {},
  },
  skillRanks: { arcana: 1, occultism: 1, society: 1 },
  hpCurrent: 24,
  ...overrides,
});
