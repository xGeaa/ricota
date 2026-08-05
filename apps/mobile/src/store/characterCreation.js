import { create } from 'zustand';

export const useCharacterCreation = create((set) => ({
  name: '',
  ancestry: null,
  char_class: null,
  stats: {
    strength: 10,
    dexterity: 10,
    constitution: 10,
    intelligence: 10,
    wisdom: 10,
    charisma: 10,
  },

  setName: (name) => set({ name }),
  setAncestry: (ancestry) => set({ ancestry }),
  setClass: (char_class) => set({ char_class }),
  setStats: (stats) => set({ stats }),
  reset: () => set({
    name: '',
    ancestry: null,
    char_class: null,
    stats: { strength: 10, dexterity: 10, constitution: 10, intelligence: 10, wisdom: 10, charisma: 10 },
  }),
}));