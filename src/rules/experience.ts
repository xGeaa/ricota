/**
 * Official PF2e experience: 1000 XP per level; the rest carries over.
 * Mirrors the award_xp RPC so characters outside a campaign behave the same.
 */
export const XP_PER_LEVEL = 1000;
export const MAX_LEVEL = 20;

export function applyXp(
  level: number,
  experience: number,
  amount: number,
): { level: number; experience: number } {
  let lvl = level;
  let xp = Math.max(0, experience + amount);
  while (xp >= XP_PER_LEVEL && lvl < MAX_LEVEL) {
    lvl += 1;
    xp -= XP_PER_LEVEL;
  }
  return { level: lvl, experience: Math.min(xp, XP_PER_LEVEL - 1) };
}

/** Standard awards from the GM Core, for the quick buttons. */
export const XP_PRESETS = [10, 20, 30, 40, 60, 80, 120] as const;
