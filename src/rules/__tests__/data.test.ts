import { ANCESTRIES, HERITAGES, VERSATILE_HERITAGES, ancestryById, heritagesFor } from '../data/ancestries';
import { BACKGROUNDS, backgroundById } from '../data/backgrounds';
import { inventoryFromCatalog, loadEquipment, loadFeats } from '../data/catalog';
import { CLASS_OPTIONS, effectiveClass, optionGroupsFor, optionsInGroup } from '../data/classOptions';
import { CLASSES, classById } from '../data/classes';
import { inventoryItemSchema } from '../schemas';
import { rankAt } from '../proficiency';

describe('generated rules data', () => {
  it('includes uncommon and rare ancestries such as the tanuki', () => {
    expect(ANCESTRIES.length).toBeGreaterThanOrEqual(50);
    const tanuki = ancestryById('tanuki');
    expect(tanuki).toMatchObject({ hp: 10, size: 'small', rarity: 'uncommon', flaws: ['wis'] });
    expect(tanuki && heritagesFor(tanuki).map((h) => h.id)).toContain('even-tempered-tanuki');
    expect(ancestryById('orc')?.boosts).toEqual(['free', 'free']);
    expect(ancestryById('sprite')?.size).toBe('tiny');
  });

  it('keeps every heritage reachable and offers versatile heritages', () => {
    const ids = new Set(ANCESTRIES.flatMap((a) => a.heritages));
    expect(HERITAGES.filter((h) => h.ancestry && !ids.has(h.id))).toEqual([]);
    expect(VERSATILE_HERITAGES.map((h) => h.id)).toEqual(
      expect.arrayContaining(['changeling', 'nephilim', 'aiuvarin']),
    );
  });

  it('keeps the ids used by characters created before the import', () => {
    for (const id of ['human', 'dwarf', 'elf', 'gnome', 'goblin', 'halfling', 'leshy', 'orc'])
      expect(ancestryById(id)).toBeDefined();
    for (const id of ['acolyte', 'criminal', 'warrior', 'field-medic', 'animal-whisperer'])
      expect(backgroundById(id)).toBeDefined();
    expect(BACKGROUNDS.length).toBeGreaterThan(300);
    expect(backgroundById('acolyte')).toMatchObject({
      skills: ['religion'],
      feats: ['Student of the Canon'],
    });
  });

  it('has options for every class that chooses one', () => {
    for (const c of CLASSES)
      for (const group of optionGroupsFor(c.id)) expect(optionsInGroup(group).length).toBeGreaterThan(1);
    expect(CLASS_OPTIONS.find((o) => o.id === 'draconic')?.tradition).toBe('choice');
  });

  it('switches the cleric to the warpriest table', () => {
    const cleric = classById('cleric');
    const warpriest = effectiveClass(cleric, { 'cleric-doctrine': 'warpriest' });
    expect(cleric && rankAt(cleric.armor.medium, 1)).toBe(0);
    expect(warpriest && rankAt(warpriest.armor.medium, 1)).toBe(1);
    expect(warpriest && rankAt(warpriest.saves.fortitude, 1)).toBe(2);
    expect(warpriest?.spellcasting && rankAt(warpriest.spellcasting.progression, 7)).toBe(1);
    expect(effectiveClass(cleric, { 'cleric-doctrine': 'cloistered-cleric' })).toBe(cleric);
  });

  it('loads feats and equipment on demand', async () => {
    const feats = await loadFeats();
    expect(feats.some((f) => f.type === 'ancestry' && f.owners.includes('tanuki') && f.level === 1)).toBe(
      true,
    );
    expect(
      feats.some((f) => f.type === 'class' && f.owners.includes('fighter') && f.name === 'Sudden Charge'),
    ).toBe(true);

    const equipment = await loadEquipment();
    const longsword = equipment.weapons.find((w) => w.id === 'longsword');
    expect(longsword).toMatchObject({ category: 'martial', die: 8, type: 'S', price: 100 });
    for (const kind of ['weapons', 'armor', 'shields', 'gear'] as const) {
      for (const item of equipment[kind]) {
        const entry = inventoryFromCatalog(kind, item, 'x');
        expect(inventoryItemSchema.safeParse(entry).success).toBe(true);
      }
    }
  });
});
