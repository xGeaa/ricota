/**
 * Condition catalog with machine-readable effects so the sheet can apply
 * penalties automatically. Descriptions are original summaries written for
 * Ricota (rules.conditions.<id>.summary); the full rules text is linked on
 * Archives of Nethys.
 */
import type { Selector } from '../modifiers';

export type ConditionGroup = 'combat' | 'senses' | 'mind' | 'body' | 'detection' | 'other';

export interface ConditionEffect {
  selectors: readonly Selector[];
  type: 'status' | 'circumstance';
  /** 'value' = the condition value (frightened 2 → −2). */
  amount: number | 'value';
}

export interface ConditionData {
  id: string;
  valued: boolean;
  /** Highest value worth offering in the picker. */
  maxValue?: number;
  group: ConditionGroup;
  effects: readonly ConditionEffect[];
  /** Other conditions that come with this one (unconscious → off-guard…). */
  implies?: readonly string[];
  /** Change to available actions per turn ('value' = −value). */
  actions?: number | 'value' | '-value';
  speed?: 'zero' | -10;
  /** Reduces max HP by level × value (drained). */
  hpMaxPerLevel?: boolean;
  /** Lowers the dying threshold by value (doomed). */
  dyingThreshold?: boolean;
  /** Decreases by 1 at the end of each of your turns (handled server-side). */
  endOfTurnDecrement?: boolean;
  /** Archives of Nethys condition id. */
  aonId: number;
  icon: string;
}

const STATUS = 'status' as const;
const CIRC = 'circumstance' as const;

export const CONDITIONS: readonly ConditionData[] = [
  {
    id: 'blinded',
    valued: false,
    group: 'senses',
    icon: 'eye-off-outline',
    aonId: 59,
    effects: [{ selectors: ['perception'], type: STATUS, amount: -4 }],
  },
  {
    id: 'clumsy',
    valued: true,
    maxValue: 4,
    group: 'body',
    icon: 'human-handsdown',
    aonId: 61,
    effects: [{ selectors: ['dex-based'], type: STATUS, amount: 'value' }],
  },
  { id: 'concealed', valued: false, group: 'detection', icon: 'weather-fog', aonId: 62, effects: [] },
  {
    id: 'confused',
    valued: false,
    group: 'mind',
    icon: 'head-question-outline',
    aonId: 63,
    effects: [],
    implies: ['off-guard'],
  },
  { id: 'controlled', valued: false, group: 'mind', icon: 'account-cog-outline', aonId: 64, effects: [] },
  { id: 'dazzled', valued: false, group: 'senses', icon: 'white-balance-sunny', aonId: 65, effects: [] },
  {
    id: 'deafened',
    valued: false,
    group: 'senses',
    icon: 'ear-hearing-off',
    aonId: 66,
    effects: [{ selectors: ['perception'], type: STATUS, amount: -2 }],
  },
  {
    id: 'doomed',
    valued: true,
    maxValue: 3,
    group: 'body',
    icon: 'skull-outline',
    aonId: 67,
    effects: [],
    dyingThreshold: true,
  },
  {
    id: 'drained',
    valued: true,
    maxValue: 4,
    group: 'body',
    icon: 'water-off-outline',
    aonId: 68,
    effects: [{ selectors: ['con-based'], type: STATUS, amount: 'value' }],
    hpMaxPerLevel: true,
  },
  {
    id: 'encumbered',
    valued: false,
    group: 'body',
    icon: 'weight',
    aonId: 70,
    effects: [],
    implies: ['clumsy'],
    speed: -10,
  },
  {
    id: 'enfeebled',
    valued: true,
    maxValue: 4,
    group: 'body',
    icon: 'arm-flex-outline',
    aonId: 71,
    effects: [{ selectors: ['str-based'], type: STATUS, amount: 'value' }],
  },
  {
    id: 'fascinated',
    valued: false,
    group: 'mind',
    icon: 'star-shooting-outline',
    aonId: 72,
    effects: [{ selectors: ['perception', 'skill-check'], type: STATUS, amount: -2 }],
  },
  {
    id: 'fatigued',
    valued: false,
    group: 'body',
    icon: 'sleep',
    aonId: 73,
    effects: [{ selectors: ['ac', 'saving-throw'], type: STATUS, amount: -1 }],
  },
  { id: 'fleeing', valued: false, group: 'mind', icon: 'run-fast', aonId: 74, effects: [] },
  {
    id: 'frightened',
    valued: true,
    maxValue: 4,
    group: 'mind',
    icon: 'emoticon-frown-outline',
    aonId: 76,
    effects: [{ selectors: ['all'], type: STATUS, amount: 'value' }],
    endOfTurnDecrement: true,
  },
  {
    id: 'grabbed',
    valued: false,
    group: 'combat',
    icon: 'hand-back-left-outline',
    aonId: 77,
    effects: [],
    implies: ['off-guard', 'immobilized'],
  },
  { id: 'hidden', valued: false, group: 'detection', icon: 'incognito', aonId: 79, effects: [] },
  {
    id: 'immobilized',
    valued: false,
    group: 'combat',
    icon: 'anchor',
    aonId: 81,
    effects: [],
    speed: 'zero',
  },
  { id: 'invisible', valued: false, group: 'detection', icon: 'ghost-outline', aonId: 83, effects: [] },
  {
    id: 'off-guard',
    valued: false,
    group: 'combat',
    icon: 'shield-off-outline',
    aonId: 58,
    effects: [{ selectors: ['ac'], type: CIRC, amount: -2 }],
  },
  {
    id: 'paralyzed',
    valued: false,
    group: 'body',
    icon: 'human-male-board',
    aonId: 85,
    effects: [],
    implies: ['off-guard'],
    actions: -3,
  },
  {
    id: 'persistent-damage',
    valued: true,
    maxValue: 9,
    group: 'combat',
    icon: 'fire',
    aonId: 86,
    effects: [],
  },
  {
    id: 'petrified',
    valued: false,
    group: 'body',
    icon: 'cube-outline',
    aonId: 87,
    effects: [],
    actions: -3,
  },
  {
    id: 'prone',
    valued: false,
    group: 'combat',
    icon: 'human-handsdown',
    aonId: 88,
    effects: [{ selectors: ['attack'], type: CIRC, amount: -2 }],
    implies: ['off-guard'],
  },
  {
    id: 'quickened',
    valued: false,
    group: 'combat',
    icon: 'lightning-bolt-outline',
    aonId: 89,
    effects: [],
    actions: 1,
  },
  {
    id: 'restrained',
    valued: false,
    group: 'combat',
    icon: 'link-variant',
    aonId: 90,
    effects: [],
    implies: ['off-guard', 'immobilized'],
  },
  {
    id: 'sickened',
    valued: true,
    maxValue: 4,
    group: 'body',
    icon: 'emoticon-sick-outline',
    aonId: 91,
    effects: [{ selectors: ['all'], type: STATUS, amount: 'value' }],
  },
  {
    id: 'slowed',
    valued: true,
    maxValue: 3,
    group: 'combat',
    icon: 'snail',
    aonId: 92,
    effects: [],
    actions: '-value',
  },
  {
    id: 'stunned',
    valued: true,
    maxValue: 4,
    group: 'mind',
    icon: 'star-four-points-outline',
    aonId: 93,
    effects: [],
    actions: '-value',
  },
  {
    id: 'stupefied',
    valued: true,
    maxValue: 4,
    group: 'mind',
    icon: 'brain',
    aonId: 94,
    effects: [{ selectors: ['int-based', 'wis-based', 'cha-based'], type: STATUS, amount: 'value' }],
  },
  {
    id: 'unconscious',
    valued: false,
    group: 'body',
    icon: 'sleep-off',
    aonId: 95,
    effects: [{ selectors: ['ac', 'perception', 'reflex'], type: STATUS, amount: -4 }],
    implies: ['blinded', 'off-guard', 'prone'],
    actions: -3,
  },
  { id: 'undetected', valued: false, group: 'detection', icon: 'eye-remove-outline', aonId: 96, effects: [] },
];

export const conditionById = (id: string): ConditionData | undefined => CONDITIONS.find((c) => c.id === id);

export const aonConditionUrl = (id: string): string => {
  const data = conditionById(id);
  return data
    ? `https://2e.aonprd.com/Conditions.aspx?ID=${data.aonId}`
    : 'https://2e.aonprd.com/Conditions.aspx';
};
