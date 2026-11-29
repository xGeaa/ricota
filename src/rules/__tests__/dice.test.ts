import { checkExpression, degreeOfSuccess, parseDice, roll, rollTerms, type Rng } from '../dice';

/** Deterministic RNG that yields the given die faces for the given sides. */
const faces = (sides: number, values: number[]): Rng => {
  let i = 0;
  return () => {
    const v = values[i++ % values.length] ?? 1;
    return (v - 1) / sides + 1e-9;
  };
};

describe('parseDice', () => {
  it('parses common expressions', () => {
    const p = parseDice('1d20 + 7');
    expect(p).toEqual({
      ok: true,
      normalized: '1d20+7',
      terms: [
        { kind: 'dice', sign: 1, count: 1, sides: 20 },
        { kind: 'mod', value: 7 },
      ],
    });
    expect(parseDice('d20').ok).toBe(true);
    expect(parseDice('2d6+1d4-1')).toMatchObject({ ok: true, normalized: '2d6+1d4-1' });
    expect(parseDice('−3+1d8')).toMatchObject({ ok: true, normalized: '-3+1d8' });
  });

  it('rejects malformed input', () => {
    expect(parseDice('')).toEqual({ ok: false, error: 'empty' });
    expect(parseDice('1d20 7')).toEqual({ ok: false, error: 'syntax' });
    expect(parseDice('abc')).toEqual({ ok: false, error: 'syntax' });
    expect(parseDice('1d1')).toEqual({ ok: false, error: 'sides' });
    expect(parseDice('60d6')).toEqual({ ok: false, error: 'tooMany' });
    expect(parseDice('0d6')).toEqual({ ok: false, error: 'syntax' });
  });
});

describe('rolling', () => {
  it('sums dice and modifiers and reports the natural d20', () => {
    const result = roll('1d20+5', { rng: faces(20, [14]) });
    expect(result?.total).toBe(19);
    expect(result?.natural).toBe(14);
  });

  it('subtracts negative dice terms', () => {
    const parsed = parseDice('2d6-1d4');
    if (!parsed.ok) throw new Error('parse failed');
    const r = rollTerms(parsed.terms, { rng: () => 0.999 });
    expect(r.total).toBe(12 - 4);
    expect(r.natural).toBeNull();
  });

  it('keeps every die within its range', () => {
    for (let i = 0; i < 500; i++) {
      const r = roll('3d6');
      expect(r?.total).toBeGreaterThanOrEqual(3);
      expect(r?.total).toBeLessThanOrEqual(18);
    }
  });

  it('builds check expressions', () => {
    expect(checkExpression(7)).toBe('1d20+7');
    expect(checkExpression(-1)).toBe('1d20-1');
    expect(checkExpression(0)).toBe('1d20');
  });
});

describe('degrees of success', () => {
  it.each([
    [30, 20, null, 'critical_success'],
    [20, 20, null, 'success'],
    [19, 20, null, 'failure'],
    [10, 20, null, 'critical_failure'],
    [15, 20, 20, 'success'],
    [25, 20, 1, 'failure'],
    [30, 20, 20, 'critical_success'],
    [5, 20, 1, 'critical_failure'],
  ] as const)('total %i vs DC %i (natural %s) → %s', (total, dc, natural, expected) => {
    expect(degreeOfSuccess(total, dc, natural)).toBe(expected);
  });

  it('is attached to rolls made against a DC', () => {
    expect(roll('1d20+10', { dc: 15, rng: faces(20, [20]) })?.degree).toBe('critical_success');
    expect(roll('1d20+10', { dc: 15, rng: faces(20, [1]) })?.degree).toBe('critical_failure');
    expect(roll('1d20+14', { dc: 15, rng: faces(20, [1]) })?.degree).toBe('failure');
  });
});
