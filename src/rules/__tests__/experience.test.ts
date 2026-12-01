import { applyXp } from '../experience';

describe('experience', () => {
  it('levels up at 1000 XP and carries the rest', () => {
    expect(applyXp(1, 900, 250)).toEqual({ level: 2, experience: 150 });
    expect(applyXp(3, 0, 2500)).toEqual({ level: 5, experience: 500 });
  });
  it('never goes below 0 nor de-levels', () => {
    expect(applyXp(4, 100, -500)).toEqual({ level: 4, experience: 0 });
  });
  it('caps at level 20', () => {
    expect(applyXp(20, 900, 500)).toEqual({ level: 20, experience: 999 });
  });
});
