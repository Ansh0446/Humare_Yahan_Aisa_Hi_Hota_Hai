import { describe, expect, it } from 'vitest';
import { mvpBreakdown, type MvpPar, type PlayerMatchStats } from './stats';

const P = (o: Partial<PlayerMatchStats>): PlayerMatchStats => ({
  name: 'X', side: 'A', batted: false, runs: 0, balls: 0, fours: 0, sixes: 0, out: false, how: '', bowled: false,
  bBalls: 0, bRuns: 0, wickets: 0, maidens: 0, dots: 0, catches: 0, runouts: 0, stumpings: 0, soRuns: 0, soBalls: 0, soWickets: 0, ...o,
});
const pts = (p: Partial<PlayerMatchStats>, par: MvpPar) => mvpBreakdown(P(p), par).total;
// a 6-over match: A made 60/4, B won 61/3 -> about 1.7 runs a ball, ~17 runs per wicket
const PAR: MvpPar = { rpb: 121 / 72, runsPerWicket: 121 / 7, teamRuns: { A: 60, B: 61 } };

describe('MVP is about what the player did, never about which team won', () => {
  it('a hero of the losing team beats every winner who did less', () => {
    const hero = pts({ side: 'A', batted: true, runs: 38, balls: 18, fours: 3, sixes: 2 }, PAR);
    const chaser = pts({ side: 'B', batted: true, runs: 30, balls: 22, fours: 2, sixes: 1 }, PAR);
    const bowler = pts({ side: 'B', bowled: true, bBalls: 12, bRuns: 25, wickets: 2, dots: 3 }, PAR);
    expect(hero).toBeGreaterThan(chaser);
    expect(hero).toBeGreaterThan(bowler);
  });
  it('a losing-side bowler who wrecked the other batting wins over the winners', () => {
    const bowler = pts({ side: 'A', bowled: true, bBalls: 12, bRuns: 9, wickets: 3, dots: 7, maidens: 1 }, PAR);
    const chaser = pts({ side: 'B', batted: true, runs: 28, balls: 20, fours: 2, sixes: 1 }, PAR);
    expect(bowler).toBeGreaterThan(chaser);
  });
  it('same runs, faster innings is worth more', () => {
    expect(pts({ batted: true, runs: 25, balls: 8, sixes: 2, fours: 1 }, PAR)).toBeGreaterThan(pts({ batted: true, runs: 25, balls: 24, fours: 1 }, PAR));
  });
  it('a slow innings in a fast match is not rewarded like a good one', () => {
    expect(pts({ batted: true, runs: 12, balls: 20 }, PAR)).toBeLessThan(pts({ batted: true, runs: 12, balls: 7 }, PAR));
  });
  it('an expensive bowler scores below a tight one with the same wickets', () => {
    expect(pts({ bowled: true, bBalls: 12, bRuns: 38, wickets: 1 }, PAR)).toBeLessThan(pts({ bowled: true, bBalls: 12, bRuns: 12, wickets: 1 }, PAR));
  });
  it('a wicketless but stingy spell is worth something, a leaky one costs points', () => {
    expect(mvpBreakdown(P({ bowled: true, bBalls: 12, bRuns: 8, dots: 6 }), PAR).bowling).toBeGreaterThan(0);
    expect(mvpBreakdown(P({ bowled: true, bBalls: 12, bRuns: 40 }), PAR).bowling).toBeLessThan(0);
  });
  it('carrying most of the team total earns a bonus', () => {
    const carried = mvpBreakdown(P({ batted: true, runs: 38, balls: 30 }), PAR).batting;
    const sameInBigTotal = mvpBreakdown(P({ batted: true, runs: 38, balls: 30 }), { ...PAR, teamRuns: { A: 140, B: 61 } }).batting;
    expect(carried).toBeGreaterThan(sameInBigTotal);
  });
  it('wickets matter more when wickets are rare', () => {
    const rare = pts({ bowled: true, bBalls: 12, bRuns: 14, wickets: 1 }, { ...PAR, runsPerWicket: 40 });
    const common = pts({ bowled: true, bBalls: 12, bRuns: 14, wickets: 1 }, { ...PAR, runsPerWicket: 8 });
    expect(rare).toBeGreaterThan(common);
  });
  it('a fielding hero adds up', () => {
    expect(pts({ catches: 2, runouts: 1 }, PAR)).toBeGreaterThan(20);
  });
  it('a duck still costs points and a player who did nothing scores zero', () => {
    expect(mvpBreakdown(P({ batted: true, out: true, balls: 2 }), PAR).batting).toBeLessThan(0);
    expect(pts({}, PAR)).toBe(0);
  });
});
