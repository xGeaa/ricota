import { predictAdjustHp, predictSetHp } from '../hp';

const base = { hp_current: 20, hp_temp: 5, dying: 0, wounded: 0 };

describe('HP prediction (mirrors SQL apply_hp)', () => {
  it('damage consumes temporary HP first', () => {
    expect(predictAdjustHp(base, -3)).toMatchObject({ hp_current: 20, hp_temp: 2 });
    expect(predictAdjustHp(base, -8)).toMatchObject({ hp_current: 17, hp_temp: 0 });
  });

  it('healing is capped at max HP but never lowers current HP', () => {
    expect(predictAdjustHp(base, 50, 24).hp_current).toBe(24);
    expect(predictAdjustHp({ ...base, hp_current: 30 }, 5, 24).hp_current).toBe(30);
  });

  it('dropping to 0 sets dying to 1 + wounded', () => {
    expect(predictAdjustHp({ ...base, wounded: 1 }, -100)).toMatchObject({ hp_current: 0, dying: 2 });
  });

  it('dying never exceeds 4', () => {
    expect(predictAdjustHp({ ...base, wounded: 3, dying: 0 }, -100).dying).toBe(4);
  });

  it('healing from 0 clears dying and increases wounded', () => {
    expect(predictAdjustHp({ hp_current: 0, hp_temp: 0, dying: 2, wounded: 1 }, 6, 30)).toMatchObject({
      hp_current: 6,
      dying: 0,
      wounded: 2,
    });
  });

  it('sets absolute values with the same bookkeeping', () => {
    expect(predictSetHp(base, 0)).toMatchObject({ hp_current: 0, dying: 1 });
    expect(predictSetHp(base, 99, 0, 30)).toMatchObject({ hp_current: 30, hp_temp: 0 });
  });
});
