/**
 * Client-side mirror of the SQL `adjust_hp` / `apply_hp` functions, used for
 * optimistic updates. The server stays authoritative; these must agree with
 * supabase/migrations/*_character_state_rpcs.sql (covered by tests on both sides).
 */
export interface HpState {
  hp_current: number;
  hp_temp: number;
  dying: number;
  wounded: number;
}

const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));

function applyHp<T extends HpState>(row: T, nextCurrent: number, nextTemp: number): T {
  const next = { ...row, hp_current: clamp(nextCurrent, 0, 9999), hp_temp: clamp(nextTemp, 0, 9999) };
  if (row.hp_current > 0 && next.hp_current === 0) {
    next.dying = Math.min(4, Math.max(row.dying, 1 + row.wounded));
  } else if (row.hp_current === 0 && next.hp_current > 0 && row.dying > 0) {
    next.dying = 0;
    next.wounded = Math.min(3, row.wounded + 1);
  }
  return next;
}

/** Damage (negative delta) eats temporary HP first; healing is capped at max. */
export function predictAdjustHp<T extends HpState>(row: T, delta: number, maxHp?: number): T {
  if (delta < 0) {
    const damage = -delta;
    const absorbed = Math.min(row.hp_temp, damage);
    return applyHp(row, row.hp_current - (damage - absorbed), row.hp_temp - absorbed);
  }
  let current = row.hp_current + delta;
  if (maxHp !== undefined) current = Math.min(current, Math.max(maxHp, row.hp_current));
  return applyHp(row, current, row.hp_temp);
}

export function predictSetHp<T extends HpState>(row: T, current: number, temp?: number, maxHp?: number): T {
  const capped = maxHp !== undefined ? Math.min(current, maxHp) : current;
  return applyHp(row, capped, temp ?? row.hp_temp);
}
