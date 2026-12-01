import { searchRows } from '../compendium/api';
import { spanishNames } from '../compendium/spanishNames';
import { isIsoDate, today } from '../diary/api';

jest.mock('@/lib/supabase', () => ({ supabase: {} }));
jest.mock('@/lib/storage', () => ({
  storage: { getItem: () => null, setItem: () => undefined, removeItem: () => undefined },
}));

const rows = [
  { n: 'Fireball', t: ['fire', 'concentrate'] },
  { n: 'Force Barrage', t: ['force'] },
  { n: 'Young Red Dragon', t: ['dragon', 'fire'] },
  { n: 'Longsword', t: ['versatile-p'] },
  { n: 'Healing Potion (Minor)', t: ['healing', 'potion'] },
  { n: 'Goblin Warrior', t: ['goblin'] },
];
const names = (q: string) => searchRows(rows, q).map((r) => r.n);

describe('spanish search', () => {
  it('finds common entries by their Spanish name', () => {
    expect(names('bola de fuego')[0]).toBe('Fireball');
    expect(names('proyectil mágico')).toEqual(['Force Barrage']);
    expect(names('espada larga')).toEqual(['Longsword']);
  });
  it('translates words in any order and ignores accents', () => {
    expect(names('dragón rojo joven')).toEqual(['Young Red Dragon']);
    expect(names('pocion curacion menor')).toEqual(['Healing Potion (Minor)']);
  });
  it('matches Spanish trait names', () => {
    expect(names('fuego')).toEqual(expect.arrayContaining(['Fireball', 'Young Red Dragon']));
  });
  it('keeps English search as it was', () => {
    expect(names('goblin')).toEqual(['Goblin Warrior']);
    expect(names('fire')[0]).toBe('Fireball');
  });
  it('exposes the Spanish name for display', () => {
    expect(spanishNames('Fireball')[0]).toBe('Bola de fuego');
    expect(spanishNames('Unknown Thing')).toEqual([]);
  });
});

describe('diary dates', () => {
  it('formats today as YYYY-MM-DD and validates input', () => {
    expect(today(new Date(2026, 11, 2))).toBe('2026-12-02');
    expect(isIsoDate('2026-12-02')).toBe(true);
    expect(isIsoDate('02/12/2026')).toBe(false);
    expect(isIsoDate('2026-13-40')).toBe(false);
  });
});
