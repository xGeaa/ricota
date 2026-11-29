import { create } from 'zustand';

import { emptyBoosts, type AbilityBoosts } from '@/rules/abilities';
import type { Ability, SkillId } from '@/rules/types';

export const WIZARD_STEPS = [
  'concept',
  'ancestry',
  'background',
  'class',
  'abilities',
  'skills',
  'summary',
] as const;
export type WizardStep = (typeof WIZARD_STEPS)[number];

export interface CharacterDraft {
  name: string;
  ancestryId: string | null;
  heritageId: string | null;
  backgroundId: string | null;
  classId: string | null;
  keyAbility: Ability | null;
  /** Picks for "one of" class skills, keyed by index in trainedSkills. */
  classSkillChoices: Record<number, SkillId>;
  /** Extra trained skills chosen by the player. */
  extraSkills: SkillId[];
  boosts: AbilityBoosts;
  deity: string;
  pronouns: string;
}

interface DraftState {
  step: number;
  draft: CharacterDraft;
  setStep: (step: number) => void;
  update: (patch: Partial<CharacterDraft>) => void;
  updateBoosts: (patch: Partial<AbilityBoosts>) => void;
  reset: () => void;
}

const initial = (): CharacterDraft => ({
  name: '',
  ancestryId: null,
  heritageId: null,
  backgroundId: null,
  classId: null,
  keyAbility: null,
  classSkillChoices: {},
  extraSkills: [],
  boosts: emptyBoosts(),
  deity: '',
  pronouns: '',
});

export const useCharacterDraft = create<DraftState>((set) => ({
  step: 0,
  draft: initial(),
  setStep: (step) => set({ step: Math.max(0, Math.min(WIZARD_STEPS.length - 1, step)) }),
  update: (patch) => set((s) => ({ draft: { ...s.draft, ...patch } })),
  updateBoosts: (patch) => set((s) => ({ draft: { ...s.draft, boosts: { ...s.draft.boosts, ...patch } } })),
  reset: () => set({ step: 0, draft: initial() }),
}));
