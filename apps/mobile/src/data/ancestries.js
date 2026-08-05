export const ANCESTRIES = [
  {
    id: 'human',
    emoji: '👤',
    bonuses: {}, // el humano elige — se maneja aparte
    freeBonus: true, // flag especial para el humano
  },
  {
    id: 'elf',
    emoji: '🌿',
    bonuses: { dexterity: 2, intelligence: 2, constitution: -2 },
  },
  {
    id: 'dwarf',
    emoji: '⛏️',
    bonuses: { constitution: 2, wisdom: 2, charisma: -2 },
  },
  {
    id: 'gnome',
    emoji: '🍄',
    bonuses: { constitution: 2, charisma: 2, strength: -2 },
  },
  {
    id: 'halfling',
    emoji: '🌾',
    bonuses: { dexterity: 2, wisdom: 2, strength: -2 },
  },
  {
    id: 'goblin',
    emoji: '🔥',
    bonuses: { dexterity: 2, charisma: 2, wisdom: -2 },
  },
];

export const getAncestryById = (id) => ANCESTRIES.find(a => a.id === id);   