import { describe, expect, it } from 'vitest';
import { addBall, hcResult, inningsOver, newInnings, resolveBall } from './hand-cricket';

describe('hand cricket rules', () => {
  it('normal: runs equal the batter number, same number is out, adjacent is not', () => {
    expect(resolveBall('normal', 8, 3)).toEqual({ out: false, runs: 8, multiplied: false });
    expect(resolveBall('normal', 7, 6).out).toBe(false);
    expect(resolveBall('normal', 5, 5)).toEqual({ out: true, runs: 0, multiplied: false });
  });
  it('multiply: same multiplies, adjacent is out, otherwise plain runs', () => {
    expect(resolveBall('multiply', 4, 4)).toEqual({ out: false, runs: 16, multiplied: true });
    expect(resolveBall('multiply', 7, 6).out).toBe(true);
    expect(resolveBall('multiply', 7, 8).out).toBe(true);
    expect(resolveBall('multiply', 8, 3)).toEqual({ out: false, runs: 8, multiplied: false });
    expect(resolveBall('multiply', 1, 10).out).toBe(false);
  });
  it('innings ends on wickets, balls or target', () => {
    const r = { mode: 'normal' as const, wickets: 1, overs: 1 };
    let i = newInnings();
    expect(inningsOver(i, r)).toBe(false);
    i = addBall(i, 3, 3, 'normal');
    expect(i.wickets).toBe(1);
    expect(inningsOver(i, r)).toBe(true);
    let j = newInnings();
    for (let k = 0; k < 6; k++) j = addBall(j, 2, 5, 'normal');
    expect(j.runs).toBe(12);
    expect(inningsOver(j, { ...r, wickets: 5 })).toBe(true);
    expect(inningsOver(newInnings(), { ...r, wickets: 5 }, 0)).toBe(true);
  });
  it('result', () => {
    const a = { ...newInnings(), runs: 10 }, b = { ...newInnings(), runs: 7 };
    expect(hcResult(a, b, true)).toBe('user');
    expect(hcResult(a, b, false)).toBe('comp');
    expect(hcResult(a, { ...b, runs: 10 }, true)).toBe('tie');
  });
});
