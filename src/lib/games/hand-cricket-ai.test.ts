import { describe, expect, it } from 'vitest';
import { compPick, type PickCtx } from './hand-cricket-ai';

const draw = (ctx: PickCtx, n = 2000) => Array.from({ length: n }, () => compPick(ctx));
const share = (xs: number[], f: (x: number) => boolean) => xs.filter(f).length / xs.length;
const sevens = Array(8).fill(7);

describe('computer picks', () => {
  it('easy covers 1-10 roughly evenly', () => {
    const xs = draw({ level: 'easy', mode: 'normal', role: 'bowl', history: sevens });
    expect(Math.min(...xs)).toBe(1);
    expect(Math.max(...xs)).toBe(10);
    expect(share(xs, (x) => x === 7)).toBeLessThan(0.2);
  });
  it('medium leans on the number the user keeps showing', () => {
    expect(share(draw({ level: 'medium', mode: 'normal', role: 'bowl', history: sevens }), (x) => x === 7)).toBeGreaterThan(0.45);
  });
  it('medium batting avoids the numbers the user keeps bowling', () => {
    expect(share(draw({ level: 'medium', mode: 'normal', role: 'bat', history: sevens }), (x) => x === 7)).toBeLessThan(0.1);
  });
  it('hard bowling in normal mode matches the user habit most of the time', () => {
    expect(share(draw({ level: 'hard', mode: 'normal', role: 'bowl', history: sevens }), (x) => x === 7)).toBeGreaterThan(0.75);
  });
  it('hard bowling in multiply mode goes for the neighbours, not the same number', () => {
    const xs = draw({ level: 'hard', mode: 'multiply', role: 'bowl', history: sevens });
    expect(share(xs, (x) => x === 6 || x === 8)).toBeGreaterThan(0.75);
  });
  it('hard batting avoids the user number and goes big', () => {
    const xs = draw({ level: 'hard', mode: 'normal', role: 'bat', history: Array(8).fill(4), wicketsLeft: 3 });
    expect(share(xs, (x) => x === 4)).toBeLessThan(0.08);
    expect(share(xs, (x) => x === 10)).toBeGreaterThan(0.7);
  });
  it('hard stays beatable (not always the same pick)', () => {
    const xs = draw({ level: 'hard', mode: 'normal', role: 'bowl', history: sevens });
    expect(share(xs, (x) => x !== 7)).toBeGreaterThan(0.08);
  });
});
