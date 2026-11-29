/**
 * Core classes with their proficiency progressions.
 *
 * Progressions follow the class advancement tables of the player rules as
 * closely as a subclass-agnostic model allows (e.g. cleric uses the cloistered
 * doctrine, monk picks Reflex then Will for "path to perfection"). Every rank
 * can be corrected per character through `rank_overrides`, so a table that
 * differs from your book never blocks play. Feature names are translated via
 * rules.features.<id>.
 */
import type {
  Ability,
  ArmorCategory,
  Rank,
  RankProgression,
  SaveId,
  SkillId,
  Tradition,
  WeaponCategory,
} from '../types';

export type SlotPattern = 'standard' | 'sorcerer';

export interface SpellcastingData {
  /** 'choice' = picked by the player (sorcerer bloodline). */
  tradition: Tradition | 'choice';
  kind: 'prepared' | 'spontaneous' | 'focus';
  progression: RankProgression;
  slots: SlotPattern | null;
  cantrips: number;
}

export interface ClassData {
  id: string;
  hp: number;
  keyAbility: readonly Ability[];
  perception: RankProgression;
  saves: Record<SaveId, RankProgression>;
  /** Skills trained by the class; nested arrays mean "pick one of". */
  trainedSkills: readonly (SkillId | readonly SkillId[])[];
  additionalSkills: number;
  weapons: Record<WeaponCategory, RankProgression>;
  armor: Record<ArmorCategory, RankProgression>;
  classDC: RankProgression;
  spellcasting: SpellcastingData | null;
  /** Gets a class feat at 1st level (all classes get one at every even level). */
  classFeatAt1: boolean;
  /** Skill increase cadence: 'odd' = 3,5,7…19; 'every' = every level from 2. */
  skillIncreases: 'odd' | 'every';
  /** Skill feats at 1st level and every level (rogue) or every even level. */
  skillFeats: 'even' | 'every';
  features: readonly (readonly [level: number, featureId: string])[];
  aon: string;
}

const T: Rank = 1;
const E: Rank = 2;
const M: Rank = 3;
const L: Rank = 4;
const NONE: RankProgression = [];

const fullCaster = (
  tradition: Tradition | 'choice',
  kind: 'prepared' | 'spontaneous',
  slots: SlotPattern,
): SpellcastingData => ({
  tradition,
  kind,
  progression: [
    [1, T],
    [7, E],
    [15, M],
    [19, L],
  ],
  slots,
  cantrips: 5,
});

export const CLASSES: readonly ClassData[] = [
  {
    id: 'alchemist',
    hp: 8,
    keyAbility: ['int'],
    perception: [
      [1, T],
      [9, E],
    ],
    saves: {
      fortitude: [
        [1, E],
        [11, M],
      ],
      reflex: [
        [1, E],
        [15, M],
      ],
      will: [
        [1, T],
        [7, E],
      ],
    },
    trainedSkills: ['crafting'],
    additionalSkills: 3,
    weapons: {
      unarmed: [
        [1, T],
        [7, E],
      ],
      simple: [
        [1, T],
        [7, E],
      ],
      martial: NONE,
      advanced: NONE,
    },
    armor: {
      unarmored: [
        [1, T],
        [13, E],
      ],
      light: [
        [1, T],
        [13, E],
      ],
      medium: [
        [1, T],
        [13, E],
      ],
      heavy: NONE,
    },
    classDC: [
      [1, T],
      [9, E],
      [17, M],
    ],
    spellcasting: null,
    classFeatAt1: true,
    skillIncreases: 'odd',
    skillFeats: 'even',
    features: [
      [1, 'alchemy'],
      [1, 'research-field'],
      [5, 'field-discovery'],
      [7, 'alchemical-weapon-expertise'],
      [7, 'iron-will'],
      [9, 'alchemical-expertise'],
      [9, 'double-brew'],
      [11, 'juggernaut'],
      [13, 'weapon-specialization'],
      [15, 'evasion'],
      [17, 'alchemical-mastery'],
      [19, 'perpetual-perfection'],
    ],
    aon: 'Alchemist',
  },
  {
    id: 'barbarian',
    hp: 12,
    keyAbility: ['str'],
    perception: [
      [1, E],
      [17, M],
    ],
    saves: {
      fortitude: [
        [1, E],
        [7, M],
        [13, L],
      ],
      reflex: [
        [1, T],
        [9, E],
      ],
      will: [
        [1, E],
        [15, M],
      ],
    },
    trainedSkills: ['athletics'],
    additionalSkills: 3,
    weapons: {
      unarmed: [
        [1, T],
        [5, E],
        [13, M],
      ],
      simple: [
        [1, T],
        [5, E],
        [13, M],
      ],
      martial: [
        [1, T],
        [5, E],
        [13, M],
      ],
      advanced: NONE,
    },
    armor: {
      unarmored: [
        [1, T],
        [13, E],
        [19, M],
      ],
      light: [
        [1, T],
        [13, E],
        [19, M],
      ],
      medium: [
        [1, T],
        [13, E],
        [19, M],
      ],
      heavy: NONE,
    },
    classDC: [
      [1, T],
      [19, E],
    ],
    spellcasting: null,
    classFeatAt1: true,
    skillIncreases: 'odd',
    skillFeats: 'even',
    features: [
      [1, 'rage'],
      [1, 'instinct'],
      [3, 'furious-footfalls'],
      [5, 'brutality'],
      [7, 'juggernaut'],
      [7, 'weapon-specialization'],
      [9, 'raging-resistance'],
      [11, 'mighty-rage'],
      [13, 'weapon-fury'],
      [15, 'indomitable-will'],
      [15, 'greater-weapon-specialization'],
      [17, 'quick-rage'],
      [19, 'devastator'],
    ],
    aon: 'Barbarian',
  },
  {
    id: 'bard',
    hp: 8,
    keyAbility: ['cha'],
    perception: [
      [1, E],
      [11, M],
    ],
    saves: {
      fortitude: [
        [1, T],
        [9, E],
      ],
      reflex: [
        [1, T],
        [3, E],
      ],
      will: [
        [1, E],
        [9, M],
        [17, L],
      ],
    },
    trainedSkills: ['occultism', 'performance'],
    additionalSkills: 4,
    weapons: {
      unarmed: [
        [1, T],
        [11, E],
      ],
      simple: [
        [1, T],
        [11, E],
      ],
      martial: NONE,
      advanced: NONE,
    },
    armor: {
      unarmored: [
        [1, T],
        [13, E],
      ],
      light: [
        [1, T],
        [13, E],
      ],
      medium: NONE,
      heavy: NONE,
    },
    classDC: [[1, T]],
    spellcasting: fullCaster('occult', 'spontaneous', 'standard'),
    classFeatAt1: false,
    skillIncreases: 'odd',
    skillFeats: 'even',
    features: [
      [1, 'muse'],
      [1, 'composition-spells'],
      [3, 'signature-spells'],
      [7, 'expert-spellcaster'],
      [9, 'performers-heart'],
      [11, 'bard-weapon-expertise'],
      [13, 'weapon-specialization'],
      [15, 'master-spellcaster'],
      [17, 'greater-resolve'],
      [19, 'legendary-spellcaster'],
      [19, 'magnum-opus'],
    ],
    aon: 'Bard',
  },
  {
    id: 'champion',
    hp: 10,
    keyAbility: ['str', 'dex'],
    perception: [
      [1, T],
      [11, E],
    ],
    saves: {
      fortitude: [
        [1, E],
        [9, M],
      ],
      reflex: [
        [1, T],
        [9, E],
      ],
      will: [
        [1, E],
        [11, M],
      ],
    },
    trainedSkills: ['religion'],
    additionalSkills: 2,
    weapons: {
      unarmed: [
        [1, T],
        [5, E],
        [13, M],
      ],
      simple: [
        [1, T],
        [5, E],
        [13, M],
      ],
      martial: [
        [1, T],
        [5, E],
        [13, M],
      ],
      advanced: NONE,
    },
    armor: {
      unarmored: [
        [1, T],
        [7, E],
        [13, M],
        [17, L],
      ],
      light: [
        [1, T],
        [7, E],
        [13, M],
        [17, L],
      ],
      medium: [
        [1, T],
        [7, E],
        [13, M],
        [17, L],
      ],
      heavy: [
        [1, T],
        [7, E],
        [13, M],
        [17, L],
      ],
    },
    classDC: [
      [1, T],
      [9, E],
      [17, M],
    ],
    spellcasting: {
      tradition: 'divine',
      kind: 'focus',
      progression: [
        [1, T],
        [9, E],
        [17, M],
      ],
      slots: null,
      cantrips: 0,
    },
    classFeatAt1: true,
    skillIncreases: 'odd',
    skillFeats: 'even',
    features: [
      [1, 'champions-cause'],
      [1, 'devotion-spells'],
      [1, 'shield-block'],
      [3, 'divine-ally'],
      [5, 'weapon-expertise'],
      [7, 'armor-expertise'],
      [7, 'weapon-specialization'],
      [9, 'champion-expertise'],
      [9, 'divine-smite'],
      [11, 'exalted-reaction'],
      [13, 'armor-mastery'],
      [15, 'greater-weapon-specialization'],
      [17, 'legendary-armor'],
      [19, 'heros-defiance'],
    ],
    aon: 'Champion',
  },
  {
    id: 'cleric',
    hp: 8,
    keyAbility: ['wis'],
    perception: [
      [1, T],
      [5, E],
    ],
    saves: {
      fortitude: [
        [1, T],
        [3, E],
      ],
      reflex: [
        [1, T],
        [11, E],
      ],
      will: [
        [1, E],
        [9, M],
      ],
    },
    trainedSkills: ['religion'],
    additionalSkills: 2,
    weapons: {
      unarmed: [
        [1, T],
        [11, E],
      ],
      simple: [
        [1, T],
        [11, E],
      ],
      martial: NONE,
      advanced: NONE,
    },
    armor: {
      unarmored: [
        [1, T],
        [13, E],
      ],
      light: NONE,
      medium: NONE,
      heavy: NONE,
    },
    classDC: [[1, T]],
    spellcasting: fullCaster('divine', 'prepared', 'standard'),
    classFeatAt1: false,
    skillIncreases: 'odd',
    skillFeats: 'even',
    features: [
      [1, 'deity'],
      [1, 'divine-font'],
      [1, 'doctrine'],
      [3, 'second-doctrine'],
      [5, 'alertness'],
      [7, 'expert-spellcaster'],
      [9, 'resolute-faith'],
      [11, 'lightning-reflexes'],
      [13, 'divine-defense'],
      [13, 'weapon-specialization'],
      [15, 'master-spellcaster'],
      [19, 'legendary-spellcaster'],
      [19, 'miraculous-spell'],
    ],
    aon: 'Cleric',
  },
  {
    id: 'druid',
    hp: 8,
    keyAbility: ['wis'],
    perception: [
      [1, T],
      [3, E],
    ],
    saves: {
      fortitude: [
        [1, T],
        [3, E],
      ],
      reflex: [
        [1, T],
        [5, E],
      ],
      will: [
        [1, E],
        [11, M],
      ],
    },
    trainedSkills: ['nature'],
    additionalSkills: 2,
    weapons: {
      unarmed: [
        [1, T],
        [11, E],
      ],
      simple: [
        [1, T],
        [11, E],
      ],
      martial: NONE,
      advanced: NONE,
    },
    armor: {
      unarmored: [
        [1, T],
        [13, E],
      ],
      light: [
        [1, T],
        [13, E],
      ],
      medium: [
        [1, T],
        [13, E],
      ],
      heavy: NONE,
    },
    classDC: [[1, T]],
    spellcasting: fullCaster('primal', 'prepared', 'standard'),
    classFeatAt1: false,
    skillIncreases: 'odd',
    skillFeats: 'even',
    features: [
      [1, 'druidic-order'],
      [1, 'anathema'],
      [1, 'wild-empathy'],
      [3, 'fortitude-expertise'],
      [5, 'lightning-reflexes'],
      [7, 'expert-spellcaster'],
      [11, 'druid-weapon-expertise'],
      [11, 'wild-willpower'],
      [13, 'weapon-specialization'],
      [15, 'master-spellcaster'],
      [19, 'legendary-spellcaster'],
      [19, 'primal-hierophant'],
    ],
    aon: 'Druid',
  },
  {
    id: 'fighter',
    hp: 10,
    keyAbility: ['str', 'dex'],
    perception: [
      [1, E],
      [7, M],
    ],
    saves: {
      fortitude: [
        [1, E],
        [9, M],
      ],
      reflex: [
        [1, E],
        [15, M],
      ],
      will: [
        [1, T],
        [3, E],
      ],
    },
    trainedSkills: [['acrobatics', 'athletics']],
    additionalSkills: 3,
    weapons: {
      unarmed: [
        [1, E],
        [5, M],
        [13, L],
      ],
      simple: [
        [1, E],
        [5, M],
        [13, L],
      ],
      martial: [
        [1, E],
        [5, M],
        [13, L],
      ],
      advanced: [
        [1, T],
        [5, E],
        [13, M],
      ],
    },
    armor: {
      unarmored: [
        [1, T],
        [11, E],
        [17, M],
      ],
      light: [
        [1, T],
        [11, E],
        [17, M],
      ],
      medium: [
        [1, T],
        [11, E],
        [17, M],
      ],
      heavy: [
        [1, T],
        [11, E],
        [17, M],
      ],
    },
    classDC: [
      [1, T],
      [11, E],
      [19, M],
    ],
    spellcasting: null,
    classFeatAt1: true,
    skillIncreases: 'odd',
    skillFeats: 'even',
    features: [
      [1, 'attack-of-opportunity'],
      [1, 'shield-block'],
      [3, 'bravery'],
      [5, 'fighter-weapon-mastery'],
      [7, 'battlefield-surveyor'],
      [7, 'weapon-specialization'],
      [9, 'combat-flexibility'],
      [9, 'juggernaut'],
      [11, 'armor-expertise'],
      [11, 'fighter-expertise'],
      [13, 'weapon-legend'],
      [15, 'evasion'],
      [15, 'greater-weapon-specialization'],
      [15, 'improved-flexibility'],
      [17, 'armor-mastery'],
      [19, 'versatile-legend'],
    ],
    aon: 'Fighter',
  },
  {
    id: 'monk',
    hp: 10,
    keyAbility: ['str', 'dex'],
    perception: [
      [1, T],
      [5, E],
    ],
    saves: {
      fortitude: [
        [1, E],
        [11, M],
      ],
      reflex: [
        [1, E],
        [7, M],
        [15, L],
      ],
      will: [[1, E]],
    },
    trainedSkills: [['acrobatics', 'athletics']],
    additionalSkills: 4,
    weapons: {
      unarmed: [
        [1, T],
        [5, E],
        [13, M],
      ],
      simple: [
        [1, T],
        [5, E],
        [13, M],
      ],
      martial: NONE,
      advanced: NONE,
    },
    armor: {
      unarmored: [
        [1, E],
        [13, M],
        [17, L],
      ],
      light: NONE,
      medium: NONE,
      heavy: NONE,
    },
    classDC: [
      [1, T],
      [9, E],
      [17, M],
    ],
    spellcasting: null,
    classFeatAt1: true,
    skillIncreases: 'odd',
    skillFeats: 'even',
    features: [
      [1, 'flurry-of-blows'],
      [1, 'powerful-fist'],
      [3, 'mystic-strikes'],
      [3, 'incredible-movement'],
      [5, 'expert-strikes'],
      [7, 'path-to-perfection'],
      [7, 'weapon-specialization'],
      [9, 'metal-strikes'],
      [9, 'monk-expertise'],
      [11, 'second-path-to-perfection'],
      [13, 'graceful-mastery'],
      [13, 'master-strikes'],
      [15, 'third-path-to-perfection'],
      [15, 'greater-weapon-specialization'],
      [17, 'graceful-legend'],
      [17, 'adamantine-strikes'],
      [19, 'perfected-form'],
    ],
    aon: 'Monk',
  },
  {
    id: 'ranger',
    hp: 10,
    keyAbility: ['str', 'dex'],
    perception: [
      [1, E],
      [7, M],
      [15, L],
    ],
    saves: {
      fortitude: [
        [1, E],
        [11, M],
      ],
      reflex: [
        [1, E],
        [7, M],
        [15, L],
      ],
      will: [
        [1, T],
        [3, E],
      ],
    },
    trainedSkills: ['nature', 'survival'],
    additionalSkills: 4,
    weapons: {
      unarmed: [
        [1, T],
        [5, E],
        [13, M],
      ],
      simple: [
        [1, T],
        [5, E],
        [13, M],
      ],
      martial: [
        [1, T],
        [5, E],
        [13, M],
      ],
      advanced: NONE,
    },
    armor: {
      unarmored: [
        [1, T],
        [11, E],
        [19, M],
      ],
      light: [
        [1, T],
        [11, E],
        [19, M],
      ],
      medium: [
        [1, T],
        [11, E],
        [19, M],
      ],
      heavy: NONE,
    },
    classDC: [
      [1, T],
      [9, E],
      [17, M],
    ],
    spellcasting: null,
    classFeatAt1: true,
    skillIncreases: 'odd',
    skillFeats: 'even',
    features: [
      [1, 'hunt-prey'],
      [1, 'hunters-edge'],
      [3, 'will-expertise'],
      [5, 'ranger-weapon-expertise'],
      [5, 'trackless-journey'],
      [7, 'evasion'],
      [7, 'weapon-specialization'],
      [9, 'natures-edge'],
      [9, 'ranger-expertise'],
      [11, 'juggernaut'],
      [11, 'medium-armor-expertise'],
      [13, 'weapon-mastery'],
      [15, 'greater-weapon-specialization'],
      [15, 'improved-evasion'],
      [17, 'masterful-hunter'],
      [19, 'swift-prey'],
    ],
    aon: 'Ranger',
  },
  {
    id: 'rogue',
    hp: 8,
    keyAbility: ['dex', 'str', 'int', 'cha'],
    perception: [
      [1, E],
      [7, M],
      [13, L],
    ],
    saves: {
      fortitude: [
        [1, T],
        [9, E],
      ],
      reflex: [
        [1, E],
        [7, M],
        [13, L],
      ],
      will: [
        [1, E],
        [17, M],
      ],
    },
    trainedSkills: ['stealth'],
    additionalSkills: 7,
    weapons: {
      unarmed: [
        [1, T],
        [5, E],
        [13, M],
      ],
      simple: [
        [1, T],
        [5, E],
        [13, M],
      ],
      martial: NONE,
      advanced: NONE,
    },
    armor: {
      unarmored: [
        [1, T],
        [13, E],
        [19, M],
      ],
      light: [
        [1, T],
        [13, E],
        [19, M],
      ],
      medium: NONE,
      heavy: NONE,
    },
    classDC: [
      [1, T],
      [11, E],
      [19, M],
    ],
    spellcasting: null,
    classFeatAt1: true,
    skillIncreases: 'every',
    skillFeats: 'every',
    features: [
      [1, 'racket'],
      [1, 'sneak-attack'],
      [1, 'surprise-attack'],
      [3, 'deny-advantage'],
      [5, 'weapon-tricks'],
      [7, 'evasive-reflexes'],
      [7, 'weapon-specialization'],
      [9, 'debilitating-strike'],
      [11, 'rogue-expertise'],
      [13, 'master-tricks'],
      [15, 'double-debilitation'],
      [15, 'greater-weapon-specialization'],
      [17, 'agile-mind'],
      [19, 'master-strike'],
    ],
    aon: 'Rogue',
  },
  {
    id: 'sorcerer',
    hp: 6,
    keyAbility: ['cha'],
    perception: [
      [1, T],
      [9, E],
    ],
    saves: {
      fortitude: [
        [1, T],
        [5, E],
      ],
      reflex: [
        [1, T],
        [11, E],
      ],
      will: [
        [1, E],
        [17, M],
      ],
    },
    trainedSkills: [],
    additionalSkills: 2,
    weapons: {
      unarmed: [
        [1, T],
        [11, E],
      ],
      simple: [
        [1, T],
        [11, E],
      ],
      martial: NONE,
      advanced: NONE,
    },
    armor: {
      unarmored: [
        [1, T],
        [13, E],
      ],
      light: NONE,
      medium: NONE,
      heavy: NONE,
    },
    classDC: [[1, T]],
    spellcasting: fullCaster('choice', 'spontaneous', 'sorcerer'),
    classFeatAt1: false,
    skillIncreases: 'odd',
    skillFeats: 'even',
    features: [
      [1, 'bloodline'],
      [1, 'sorcerous-potency'],
      [3, 'signature-spells'],
      [5, 'magical-fortitude'],
      [7, 'expert-spellcaster'],
      [9, 'alertness'],
      [11, 'lightning-reflexes'],
      [11, 'weapon-expertise'],
      [13, 'defensive-robes'],
      [13, 'weapon-specialization'],
      [15, 'master-spellcaster'],
      [17, 'majestic-will'],
      [19, 'legendary-spellcaster'],
      [19, 'bloodline-paragon'],
    ],
    aon: 'Sorcerer',
  },
  {
    id: 'wizard',
    hp: 6,
    keyAbility: ['int'],
    perception: [
      [1, T],
      [11, E],
    ],
    saves: {
      fortitude: [
        [1, T],
        [9, E],
      ],
      reflex: [
        [1, T],
        [5, E],
      ],
      will: [
        [1, E],
        [17, M],
      ],
    },
    trainedSkills: ['arcana'],
    additionalSkills: 2,
    weapons: {
      unarmed: [
        [1, T],
        [11, E],
      ],
      simple: [
        [1, T],
        [11, E],
      ],
      martial: NONE,
      advanced: NONE,
    },
    armor: {
      unarmored: [
        [1, T],
        [13, E],
      ],
      light: NONE,
      medium: NONE,
      heavy: NONE,
    },
    classDC: [[1, T]],
    spellcasting: fullCaster('arcane', 'prepared', 'standard'),
    classFeatAt1: false,
    skillIncreases: 'odd',
    skillFeats: 'even',
    features: [
      [1, 'arcane-school'],
      [1, 'arcane-bond'],
      [1, 'arcane-thesis'],
      [5, 'reflex-expertise'],
      [7, 'expert-spellcaster'],
      [9, 'magical-fortitude'],
      [11, 'alertness'],
      [11, 'wizard-weapon-expertise'],
      [13, 'defensive-robes'],
      [13, 'weapon-specialization'],
      [15, 'master-spellcaster'],
      [17, 'prodigious-will'],
      [19, 'legendary-spellcaster'],
      [19, 'archwizards-spellcraft'],
    ],
    aon: 'Wizard',
  },
];

export const classById = (id: string | null | undefined): ClassData | undefined =>
  CLASSES.find((c) => c.id === id);
