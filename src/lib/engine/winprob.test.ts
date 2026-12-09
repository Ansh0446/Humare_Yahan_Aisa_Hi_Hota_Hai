import { describe, expect, it } from 'vitest';
import { replay } from './innings';
import { winProbability } from './winprob';
import type { BallEv, Ev, MatchConfig } from './types';

const names = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i + 1}`);
const cfg = (over = 2): MatchConfig => ({
  id: 'p', createdAt: 1, teamA: 'A', teamB: 'B', squads: { A: names('A', 4), B: names('B', 4) }, captains: {}, keepers: {}, overs: over,
  rules: { lastManStands: false, oneTipOneHand: false, bowlerLimit: 0 }, wideRuns: 1, noBallRuns: 1, tossWinner: 'A', tossChoice: 'bat', battingFirst: 'A', potmMode: 'auto', status: 'live', superOvers: [],
});
const R = (inn: number, runs: number): BallEv => ({ t: 'ball', inn, kind: 'run', runs });
const first = (runs: number[]): Ev[] => [{ t: 'start', inn: 1, striker: 'A1', nonStriker: 'A2', bowler: 'B1' }, ...runs.map((r) => R(1, r)), { t: 'end', inn: 1 }];
const chase = (c: MatchConfig, firstRuns: number[], second: number[]) => replay(c, [...first(firstRuns), { t: 'start', inn: 2, striker: 'B1', nonStriker: 'B2', bowler: 'A1' }, ...second.map((r) => R(2, r))]);

describe('winProbability', () => {
  it('is null in the first innings and when nothing is being chased', () => {
    const c = cfg();
    expect(winProbability(c, replay(c, [{ t: 'start', inn: 1, striker: 'A1', nonStriker: 'A2', bowler: 'B1' }, R(1, 1)]))).toBeNull();
  });
  it('is huge when 1 run is needed with balls and wickets left, and tiny for an impossible chase', () => {
    const c = cfg();
    const easy = winProbability(c, chase(c, [1, 1, 1, 0, 0, 0, 1, 1, 0, 0, 0, 0], [0]))!; // target 6... chase has 11 balls
    const hard = winProbability(c, chase(c, [6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6], [0]))!; // target 73
    expect(easy.b).toBeGreaterThan(70);
    expect(hard.b).toBeLessThan(2);
    expect(easy.a + easy.b + easy.draw).toBe(100);
  });
  it('gives the same number for the same position', () => {
    const c = cfg();
    const ms = chase(c, [4, 1, 6, 0, 2, 1, 4, 4, 0, 1, 1, 0], [1, 0, 4]);
    expect(winProbability(c, ms)).toEqual(winProbability(c, ms));
  });
  it('moves toward the chasing side as runs come', () => {
    const c = cfg();
    const f = [4, 1, 6, 0, 2, 1, 4, 4, 0, 1, 1, 0]; // 24
    const before = winProbability(c, chase(c, f, [0]))!.b;
    const after = winProbability(c, chase(c, f, [0, 6, 6, 4, 4]))!.b;
    expect(after).toBeGreaterThan(before);
  });
  it('shows a draw share in Test', () => {
    const c = { ...cfg(20), format: 'test' as const };
    const ev: Ev[] = [{ t: 'start', inn: 1, striker: 'A1', nonStriker: 'A2', bowler: 'B1' }, R(1, 1), R(1, 1), { t: 'end', inn: 1 }, { t: 'start', inn: 2, striker: 'B1', nonStriker: 'B2', bowler: 'A1' }, R(2, 4), { t: 'end', inn: 2 }, { t: 'start', inn: 3, striker: 'A1', nonStriker: 'A2', bowler: 'B1' }, R(3, 1), { t: 'end', inn: 3 }, { t: 'start', inn: 4, striker: 'B1', nonStriker: 'B2', bowler: 'A1' }, R(4, 0)];
    const p = winProbability(c, replay(c, ev));
    expect(p).not.toBeNull();
    expect(p!.a + p!.b + p!.draw).toBe(100);
  });
});
