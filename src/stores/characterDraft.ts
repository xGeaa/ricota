import { create } from 'zustand';

import { emptyBoosts, type AbilityBoosts } from '@/rules/abilities';
import type { EquipmentKind } from '@/rules/data/catalog';
import type { Feat } from '@/rules/schemas';
import type { Ability, SkillId } from '@/rules/types';

export const WIZARD_STEPS = [
  'concept',
  'ancestry',
  'background',
  'class',
  'abilities',
  'skills',
  'feats',
  'equipment',
  'summary',
] as const;
export type WizardStep = (typeof WIZARD_STEPS)[number];

/** An item picked from the equipment catalogue. */
export interface DraftItem {
  kind: EquipmentKind;
  ref: string;
  quantity: number;
}

export interface CharacterDraft {
  name: string;
  ancestryId: string | null;
  heritageId: string | null;
  backgroundId: string | null;
  classId: string | null;
  keyAbility: Ability | null;
  /** Class options by group, e.g. { 'barbarian-instinct': 'fury-instinct' }. */
  options: Record<string, string>;
  /** Picks for "one of" class skills, keyed by index in trainedSkills. */
  classSkillChoices: Record<number, SkillId>;
  /** Extra trained skills chosen by the player. */
  extraSkills: SkillId[];
  boosts: AbilityBoosts;
  /** Feats picked at 1st level (from the catalogue or written by hand). */
  feats: Feat[];
  items: DraftItem[];
  /** Skip the rule checks; everything stays editable. */
  freeMode: boolean;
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

export const initialDraft = (): CharacterDraft => ({
  name: '',
  ancestryId: null,
  heritageId: null,
  backgroundId: null,
  classId: null,
  keyAbility: null,
  options: {},
  classSkillChoices: {},
  extraSkills: [],
  boosts: emptyBoosts(),
  feats: [],
  items: [],
  freeMode: false,
  deity: '',
  pronouns: '',
});

export const useCharacterDraft = create<DraftState>((set) => ({
  step: 0,
  draft: initialDraft(),
  setStep: (step) => set({ step: Math.max(0, Math.min(WIZARD_STEPS.length - 1, step)) }),
  update: (patch) => set((s) => ({ draft: { ...s.draft, ...patch } })),
  updateBoosts: (patch) => set((s) => ({ draft: { ...s.draft, boosts: { ...s.draft.boosts, ...patch } } })),
  reset: () => set({ step: 0, draft: initialDraft() }),
}));
