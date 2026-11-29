import type { ClassData, SlotPattern } from './data/classes';

/** Highest spell rank a full caster can cast at a level (rank 10 from 19th). */
export function maxSpellRank(level: number): number {
  if (level >= 19) return 10;
  return Math.min(9, Math.ceil(level / 2));
}

/**
 * Spell slots per rank for full casters.
 * standard (bard, cleric, druid, wizard): 2 slots when a rank is new
 * (odd levels), 3 afterwards. sorcerer: 3 then 4. Rank 10 always has 1.
 */
export function spellSlots(level: number, pattern: SlotPattern): Record<number, number> {
  const slots: Record<number, number> = {};
  const capped = Math.min(level, 18);
  const top = Math.min(9, Math.ceil(capped / 2));
  const full = pattern === 'sorcerer' ? 4 : 3;
  for (let rank = 1; rank <= top; rank++) {
    const isNewest = rank === top && capped % 2 === 1 && level < 19;
    slots[rank] = isNewest ? full - 1 : full;
  }
  if (level >= 19) slots[10] = 1;
  return slots;
}

export function classSpellSlots(classData: ClassData | undefined, level: number): Record<number, number> {
  const sc = classData?.spellcasting;
  if (!sc || !sc.slots) return {};
  return spellSlots(level, sc.slots);
}
