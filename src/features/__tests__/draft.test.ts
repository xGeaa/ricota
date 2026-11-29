import { emptyBoosts } from '@/rules/abilities';
import type { CharacterDraft } from '@/stores/characterDraft';

import {
  draftToInsert,
  extraSkillAllowance,
  grantedSkills,
  previewSheet,
  stepIssues,
} from '../characters/draft';

const draft = (patch: Partial<CharacterDraft> = {}): CharacterDraft => ({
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
    expect(stepIssues(draft({ keyAbility: 'wis' }), 'class')).toEqual(['keyAbility']);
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
});
