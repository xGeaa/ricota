import type { Rank, RankProgression } from './types';

/** Proficiency bonus: untrained adds nothing; otherwise 2 × rank + level. */
export const proficiencyBonus = (rank: Rank, level: number): number => (rank === 0 ? 0 : rank * 2 + level);

/** Rank granted by a progression table at a given level. */
export function rankAt(progression: RankProgression, level: number): Rank {
  let rank: Rank = 0;
  for (const [from, r] of progression) {
    if (level >= from && r > rank) rank = r;
  }
  return rank;
}

export const clampRank = (value: unknown): Rank => {
  const n = typeof value === 'number' ? Math.round(value) : 0;
  return (n < 0 ? 0 : n > 4 ? 4 : n) as Rank;
};

export const RANK_KEYS = ['untrained', 'trained', 'expert', 'master', 'legendary'] as const;
export const rankKey = (rank: Rank): (typeof RANK_KEYS)[number] => RANK_KEYS[rank];
