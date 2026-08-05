export const CLASSES = [
  { id: 'fighter', emoji: '⚔️', keyAbility: 'strength' },
  { id: 'wizard', emoji: '🔮', keyAbility: 'intelligence' },
  { id: 'rogue', emoji: '🗡️', keyAbility: 'dexterity' },
  { id: 'cleric', emoji: '✝️', keyAbility: 'wisdom' },
  { id: 'ranger', emoji: '🏹', keyAbility: 'dexterity' },
  { id: 'bard', emoji: '🎵', keyAbility: 'charisma' },
  { id: 'barbarian', emoji: '🪓', keyAbility: 'strength' },
  { id: 'druid', emoji: '🌿', keyAbility: 'wisdom' },
];

export const getClassById = (id) => CLASSES.find(c => c.id === id);