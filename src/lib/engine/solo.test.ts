import { describe, expect, it } from 'vitest';
import { planInnings, replay } from './innings';
import { computeResult, liveSummary, rankSolo, soloRows } from './result';
import { matchPlayerStats } from './stats';
import type { BallEv, Ev, MatchConfig } from './types';

const P = ['P1', 'P2', 'P3'];
const cfg = (): MatchConfig => ({
  id: 's1', createdAt: 1, teamA: 'Solo', teamB: '3 players', format: 'solo',
  squads: { A: [...P], B: [...P] }, captains: {}, keepers: {}, overs: 1,
  rules: { lastManStands: false, oneTipOneHand: false, bowlerLimit: 0 },
  wideRuns: 1, noBallRuns: 1, tossWinner: 'A', tossChoice: 'bat', battingFirst: 'A',
  potmMode: 'auto', status: 'live', superOvers: [],
});
const R = (inn: number, runs: number): BallEv => ({ t: 'ball', inn, kind: 'run', runs });
const OUT = (inn: number): BallEv => ({ t: 'ball', inn, kind: 'run', runs: 0, wicket: { type: 'Bowled', out: '' } });
const turn = (inn: number, bowler: string, balls: BallEv[]): Ev[] => [{ t: 'start', inn, striker: P[inn - 1]!, nonStriker: null, bowler }, ...balls];

describe('solo match', () => {
  it('plans one batter per innings and everyone else bowls', () => {
    const p = planInnings(cfg(), cfg().squads, 2);
    expect(p.batPool).toEqual(['P2']);
    expect(p.bowlPool).toEqual(['P1', 'P3']);
  });
  it('a turn ends on overs or on out, and has no target or wicket rotation', () => {
    const c = cfg();
    const ev = [...turn(1, 'P2', [R(1, 4), R(1, 1), R(1, 6), R(1, 0), R(1, 0), R(1, 1)]), ...turn(2, 'P1', [R(2, 2), OUT(2)])];
    const ms = replay(c, ev);
    expect(ms.byInn[1]!.finished).toBe(true);
    expect(ms.byInn[1]!.finishReason).toBe('overs');
    expect(ms.byInn[1]!.runs).toBe(12);
    expect(ms.byInn[2]!.finishReason).toBe('allout');
    expect(ms.byInn[2]!.target).toBeUndefined();
    expect(computeResult(c, ms).done).toBe(false);
    expect(liveSummary(c, ms)).toMatch(/Turn 2 of 3/);
  });
  it('highest score wins after everyone batted; wickets credit the bowler', () => {
    const c = cfg();
    const ev = [
      ...turn(1, 'P2', [R(1, 4), R(1, 4), OUT(1)]),
      ...turn(2, 'P1', [R(2, 6), R(2, 6), R(2, 0), R(2, 0), R(2, 0), R(2, 0)]),
      ...turn(3, 'P1', [R(3, 1), OUT(3)]),
    ];
    const ms = replay(c, ev);
    const res = computeResult(c, ms);
    expect(res.done).toBe(true);
    expect(res.winnerName).toBe('P2');
    expect(res.text).toBe('P2 won with 12 (6)');
    const rows = rankSolo(soloRows(c, ms));
    expect(rows.map((r) => r.name)).toEqual(['P2', 'P1', 'P3']);
    expect(rows.find((r) => r.name === 'P2')!.wickets).toBe(1);
    expect(matchPlayerStats(c, ms)['P1']!.side).toBeNull();
  });
  it('same runs: fewer balls wins, otherwise tied', () => {
    const c = cfg();
    const mk = (b1: BallEv[], b2: BallEv[]) => replay(c, [...turn(1, 'P2', b1), ...turn(2, 'P1', b2), ...turn(3, 'P1', [OUT(3)])]);
    const win = computeResult(c, mk([R(1, 6), OUT(1)], [R(2, 3), R(2, 3), OUT(2)]));
    expect(win.winnerName).toBe('P1');
    const tie = computeResult(c, mk([R(1, 6), OUT(1)], [R(2, 6), OUT(2)]));
    expect(tie.winner).toBe('tie');
    expect(tie.text).toBe('Tied: P1, P2');
  });
});
