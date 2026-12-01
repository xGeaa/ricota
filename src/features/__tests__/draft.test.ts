import { emptyBoosts } from '@/rules/abilities';
import { initialDraft, type CharacterDraft } from '@/stores/characterDraft';

import { loadEquipment } from '@/rules/data/catalog';

import {
  STARTING_BUDGET_CP,
  backgroundFeats,
  cartTotal,
  draftToInsert,
  extraSkillAllowance,
  featSlots,
  grantedSkills,
  previewSheet,
  stepIssues,
} from '../characters/draft';

const draft = (patch: Partial<CharacterDraft> = {}): CharacterDraft => ({
  ...initialDraft(),
  name: 'Pip',
  ancestryId: 'halfling',
  heritageId: 'gutsy-halfling',
  backgroundId: 'criminal',
  classId: 'rogue',
  keyAbility: 'dex',
  classSkillChoices: {},
  extraSkills: [],
  boosts: {
    ...emptyBoosts(),
    ancestryFree: ['cha'],
    backgroundChoice: 'dex',
    backgroundFree: 'int',
    free: ['dex', 'con', 'int', 'cha'],
  },
  deity: '',
  pronouns: '',
  ...patch,
});

describe('character wizard', () => {
  it('grants class and background skills and counts the allowance', () => {
    const d = draft();
    expect(grantedSkills(d).fixed.sort()).toEqual(['stealth']);
    const sheet = previewSheet(d);
    expect(sheet.scores).toMatchObject({ dex: 18, int: 14, cha: 14, str: 8 });
    // rogue 7 + Int 2 + 1 (criminal's Stealth overlaps the class skill)
    expect(extraSkillAllowance(d, sheet.mods.int)).toBe(10);
  });

  it('flags incomplete steps', () => {
    expect(stepIssues(draft({ name: ' ' }), 'concept')).toEqual(['name']);
    expect(stepIssues(draft({ heritageId: null }), 'ancestry')).toEqual(['heritage']);
    expect(stepIssues(draft({ keyAbility: 'wis' }), 'class')).toEqual(['classOption', 'keyAbility']);
    expect(stepIssues(draft({ options: { 'rogue-racket': 'thief' } }), 'class')).toEqual([]);
    expect(stepIssues(draft({ boosts: emptyBoosts() }), 'abilities')).toEqual(['boosts']);
    expect(stepIssues(draft(), 'skills')).toEqual(['skills']);
  });

  it('requires the "one of" class skill to be chosen', () => {
    const d = draft({ classId: 'fighter', keyAbility: 'str', backgroundId: 'warrior' });
    expect(grantedSkills(d).pending).toBe(1);
    expect(grantedSkills({ ...d, classSkillChoices: { 0: 'athletics' } }).fixed).toContain('athletics');
  });

  it('builds an insert payload with full HP and the background lore', () => {
    const payload = draftToInsert(draft(), (lore) => `Lore ${lore}`);
    expect(payload).toMatchObject({ name: 'Pip', level: 1, hp_current: 6 + 8 + 1, key_ability: 'dex' });
    expect(payload.lores).toEqual([{ id: 'lore-underworld', name: 'Lore underworld', rank: 1 }]);
    expect(payload.skill_ranks).toMatchObject({ stealth: 1 });
  });

  it('applies class options: racket skills, key attribute and armor', () => {
    const thief = draft({ options: { 'rogue-racket': 'thief' } });
    expect(grantedSkills(thief).fixed).toEqual(expect.arrayContaining(['stealth', 'thievery']));
    expect(stepIssues({ ...thief, keyAbility: 'str' }, 'class')).toEqual(['keyAbility']);

    const ruffian = draft({ options: { 'rogue-racket': 'ruffian' }, keyAbility: 'str' });
    expect(stepIssues(ruffian, 'class')).toEqual([]);
    expect(draftToInsert(ruffian, (l) => l).rank_overrides).toEqual({ medium: 1 });
  });

  it('fixes the sorcerer tradition from the bloodline', () => {
    const d = draft({
      classId: 'sorcerer',
      keyAbility: 'cha',
      options: { 'sorcerer-bloodline': 'fey' },
    });
    expect(draftToInsert(d, (l) => l).details).toMatchObject({ tradition: 'primal' });
    expect(previewSheet(d).spellcasting?.tradition).toBeNull();
  });

  it('counts feat slots and adds the background skill feat', () => {
    expect(featSlots(draft()).map((s) => s.type)).toEqual(['ancestry', 'class', 'skill']);
    expect(featSlots(draft({ classId: 'fighter' })).map((s) => s.type)).toEqual(['ancestry', 'class']);
    expect(backgroundFeats(draft())).toEqual([expect.objectContaining({ name: 'Experienced Smuggler' })]);
    expect(stepIssues(draft(), 'feats')).toEqual(['feats']);
  });

  it('free mode only requires the essentials', () => {
    const free = draft({ freeMode: true, heritageId: null, boosts: emptyBoosts(), feats: [] });
    expect(stepIssues(free, 'ancestry')).toEqual([]);
    expect(stepIssues(free, 'abilities')).toEqual([]);
    expect(stepIssues(free, 'skills')).toEqual([]);
    expect(stepIssues(free, 'feats')).toEqual([]);
    expect(stepIssues({ ...free, keyAbility: 'wis' }, 'class')).toEqual([]);
    expect(stepIssues({ ...free, keyAbility: null }, 'class')).toEqual(['keyAbility']);
  });

  it('applies manual score adjustments', () => {
    const d = draft({ boosts: { ...draft().boosts, manual: { str: 4, cha: -2 } } });
    expect(previewSheet(d).scores).toMatchObject({ str: 12, cha: 12 });
  });

  it('spends the starting budget on catalogue equipment', async () => {
    const catalog = await loadEquipment();
    const d = draft({
      items: [
        { kind: 'weapons', ref: 'rapier', quantity: 1 },
        { kind: 'armor', ref: 'leather-armor', quantity: 1 },
        { kind: 'gear', ref: 'rope', quantity: 2 },
      ],
    });
    const total = cartTotal(d, catalog);
    expect(total).toBeGreaterThan(0);
    expect(stepIssues(d, 'equipment', catalog)).toEqual([]);
    const payload = draftToInsert(d, (l) => l, catalog);
    const inventory = payload.inventory as { kind: string; worn: boolean; quantity: number }[];
    expect(inventory.map((i) => i.kind)).toEqual(['weapon', 'armor', 'gear']);
    expect(inventory[1]?.worn).toBe(true);
    expect(inventory[2]?.quantity).toBe(2);
    const money = payload.currency as { gp: number; sp: number; cp: number };
    expect(money.gp * 100 + money.sp * 10 + money.cp).toBe(STARTING_BUDGET_CP - total);

    const pricey = draft({ items: [{ kind: 'armor', ref: 'full-plate', quantity: 1 }] });
    expect(stepIssues(pricey, 'equipment', catalog)).toEqual(['budget']);
    expect(stepIssues({ ...pricey, freeMode: true }, 'equipment', catalog)).toEqual([]);
  });
});
