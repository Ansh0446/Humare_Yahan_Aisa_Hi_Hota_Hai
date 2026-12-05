import { describe, expect, it } from 'vitest';
import { availableBatters, bowlerStatus, replay, undoLast } from './innings';
import { computeResult, liveSummary, poolLeft } from './result';
import type { BallEv, Ev, MatchConfig } from './types';
import { buildBackup, parseBackup } from '../backup';

const names = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i + 1}`);
function cfgOf(overs = 20, over: Partial<MatchConfig> = {}): MatchConfig {
  return {
    id: 't1',
    createdAt: 1,
    teamA: 'Team A',
    teamB: 'Team B',
    squads: { A: names('A', 5), B: names('B', 5) },
    captains: {},
    keepers: {},
    overs,
    format: 'test',
    rules: { lastManStands: false, oneTipOneHand: false, bowlerLimit: 0 },
    wideRuns: 1,
    noBallRuns: 1,
    tossWinner: 'A',
    tossChoice: 'bat',
    battingFirst: 'A',
    potmMode: 'auto',
    status: 'live',
    superOvers: [],
    ...over,
  };
}
const W = (inn: number): BallEv => ({ t: 'ball', inn, kind: 'run', runs: 0, wicket: { type: 'Bowled', out: '' } });
const R = (inn: number, runs: number): BallEv => ({ t: 'ball', inn, kind: 'run', runs });

/** Starts an innings (first two of the batting side open, first of the other side bowls) and plays `balls`. */
function play(cfg: MatchConfig, ev: Ev[], inn: number, balls: BallEv[], end?: 'declare') {
  const ms0 = replay(cfg, ev);
  const bat = inn % 2 === 1 ? 'A' : 'B';
  const bowl = bat === 'A' ? 'B' : 'A';
  ev.push({ t: 'start', inn, striker: `${bat}1`, nonStriker: `${bat}2`, bowler: `${bowl}1` });
  void ms0;
  for (const b of balls) {
    const ms = replay(cfg, ev);
    const st = ms.byInn[inn]!;
    if (st.finished) break;
    if (st.needBatter) ev.push({ t: 'newBatter', inn, name: availableBatters(cfg, st, ms.squads)[0]! });
    if (st.needBowler) ev.push({ t: 'newBowler', inn, name: ms.squads[st.bowlingSide].find((n) => bowlerStatus(cfg, st, n) === 'ok')! });
    ev.push(b);
  }
  if (end === 'declare') ev.push({ t: 'declare', inn });
}
const dots = (inn: number, n: number) => Array.from({ length: n }, () => R(inn, 0));
const res = (cfg: MatchConfig, ev: Ev[]) => computeResult(cfg, replay(cfg, ev));

describe('Test format: innings and overs pool', () => {
  it('batting sides alternate and each innings gets what the pool has left', () => {
    const cfg = cfgOf(20);
    const ev: Ev[] = [];
    play(cfg, ev, 1, [...dots(1, 11), R(1, 4)], 'declare'); // 2 overs, 12 balls... 12th ball makes 4
    const ms = replay(cfg, ev);
    expect(ms.byInn[1]!.finished).toBe(true);
    expect(ms.byInn[1]!.finishReason).toBe('declared');
    expect(ms.byInn[1]!.balls).toBe(12);
    play(cfg, ev, 2, [R(2, 1)]);
    const i2 = replay(cfg, ev).byInn[2]!;
    expect(i2.battingSide).toBe('B');
    expect(i2.maxBalls).toBe(120 - 12);
    expect(i2.target).toBeUndefined();
    expect(poolLeft(replay(cfg, ev))).toBe(120 - 12 - 1);
  });
  it('an innings runs out when the shared pool runs out and the match is drawn', () => {
    const cfg = cfgOf(2); // 12 balls total
    const ev: Ev[] = [];
    play(cfg, ev, 1, dots(1, 12));
    const ms = replay(cfg, ev);
    expect(ms.byInn[1]!.finishReason).toBe('overs');
    expect(computeResult(cfg, ms)).toMatchObject({ done: true, winType: 'draw', text: 'Match drawn' });
  });
  it('innings 2 taking the whole pool also ends in a draw', () => {
    const cfg = cfgOf(4); // 24 balls
    const ev: Ev[] = [];
    play(cfg, ev, 1, [R(1, 6), ...dots(1, 5)], 'declare'); // 6 balls
    play(cfg, ev, 2, dots(2, 40));
    expect(replay(cfg, ev).byInn[2]!.balls).toBe(18);
    expect(res(cfg, ev).winType).toBe('draw');
  });
  it('declare does nothing before the innings started and can be undone', () => {
    const cfg = cfgOf(20);
    const ev: Ev[] = [];
    play(cfg, ev, 1, [R(1, 2)], 'declare');
    expect(replay(cfg, undoLast(ev)).byInn[1]!.finished).toBe(false);
    expect(replay(cfg, undoLast(ev)).byInn[1]!.runs).toBe(2);
  });
  it('change of total overs changes the pool for the running innings', () => {
    const cfg = cfgOf(10);
    const ev: Ev[] = [];
    play(cfg, ev, 1, [R(1, 1)]);
    ev.push({ t: 'setOvers', inn: 1, overs: 12 });
    const ms = replay(cfg, ev);
    expect(ms.pool).toBe(72);
    expect(ms.byInn[1]!.maxBalls).toBe(72);
  });
});

describe('Test format: results', () => {
  // inn1 A 20 (decl), inn2 B 10 (decl), inn3 A 15 (decl) -> A total 35, B needs 26
  const setup = () => {
    const cfg = cfgOf(40);
    const ev: Ev[] = [];
    play(cfg, ev, 1, [R(1, 6), R(1, 6), R(1, 6), R(1, 2)], 'declare');
    play(cfg, ev, 2, [R(2, 6), R(2, 4)], 'declare');
    play(cfg, ev, 3, [R(3, 6), R(3, 6), R(3, 3)], 'declare');
    return { cfg, ev };
  };
  it('sets the fourth innings target from both sides totals', () => {
    const { cfg, ev } = setup();
    play(cfg, ev, 4, [R(4, 1)]);
    expect(replay(cfg, ev).byInn[4]!.target).toBe(20 + 15 - 10 + 1);
    expect(liveSummary(cfg, replay(cfg, ev))).toContain('Chasing 26');
  });
  it('successful chase: chasing side wins by wickets', () => {
    const { cfg, ev } = setup();
    play(cfg, ev, 4, [R(4, 6), R(4, 6), R(4, 6), R(4, 6), R(4, 2)]);
    expect(res(cfg, ev)).toMatchObject({ done: true, winner: 'B', winType: 'wickets', text: 'Team B won by 4 wickets' });
  });
  it('chasing side all out: higher total wins by runs', () => {
    const { cfg, ev } = setup();
    play(cfg, ev, 4, [R(4, 6), R(4, 6), R(4, 6), W(4), W(4), W(4), W(4)]);
    // B total 10 + 18 = 28 vs A 35
    expect(res(cfg, ev)).toMatchObject({ done: true, winner: 'A', winType: 'runs', margin: 7, text: 'Team A won by 7 runs' });
  });
  it('chasing side all out on equal totals: tie', () => {
    const { cfg, ev } = setup();
    play(cfg, ev, 4, [R(4, 6), R(4, 6), R(4, 6), R(4, 6), R(4, 1), W(4), W(4), W(4), W(4)]);
    // 25 runs -> B 35 = A 35, all out one short of the target
    expect(res(cfg, ev)).toMatchObject({ done: true, winner: 'tie', winType: 'tie', superOverAvailable: false });
  });
  it('pool runs out in the chase: draw', () => {
    const cfg = cfgOf(7); // 42 balls
    const ev: Ev[] = [];
    play(cfg, ev, 1, [R(1, 6), R(1, 6), R(1, 6)], 'declare'); // 18
    play(cfg, ev, 2, [R(2, 4)], 'declare'); // 14
    play(cfg, ev, 3, [R(3, 6)], 'declare'); // 24, A 24 B 4 -> target 21
    expect(replay(cfg, ev).byInn[4]).toBeUndefined();
    expect(poolLeft(replay(cfg, ev))).toBe(42 - 3 - 1 - 1);
    play(cfg, ev, 4, [R(4, 1), ...dots(4, 60)]);
    expect(res(cfg, ev).winType).toBe('draw');
  });
  it('first side bowled out and trailing both ways: win by an innings', () => {
    const cfg = cfgOf(40);
    const ev: Ev[] = [];
    play(cfg, ev, 1, [R(1, 4)], 'declare');
    play(cfg, ev, 2, [R(2, 6), R(2, 6), R(2, 6), R(2, 6), R(2, 6), R(2, 6), R(2, 6), R(2, 6)], 'declare'); // 48
    play(cfg, ev, 3, [R(3, 1), W(3), W(3), W(3), W(3)]);
    expect(replay(cfg, ev).byInn[3]!.finishReason).toBe('allout');
    expect(res(cfg, ev)).toMatchObject({ done: true, winner: 'B', winType: 'innings', margin: 48 - 5, text: 'Team B won by an innings and 43 runs' });
  });
  it('a limited-overs match is unaffected', () => {
    const cfg = cfgOf(2, { format: undefined });
    const ev: Ev[] = [];
    play(cfg, ev, 1, dots(1, 12));
    expect(replay(cfg, ev).byInn[1]!.maxBalls).toBe(12);
    expect(res(cfg, ev).text).toBe('Innings break');
  });
});

describe('Test format: backup', () => {
  it('declare events and the format survive a backup round trip', () => {
    const cfg = cfgOf(20);
    const ev: Ev[] = [];
    play(cfg, ev, 1, [R(1, 1)], 'declare');
    const data = { teams: [], players: [], matches: [{ cfg, events: ev }], tournaments: [], presets: [] };
    const out = parseBackup(buildBackup(data));
    expect(out.ok).toBe(true);
    if (out.ok) {
      expect(out.data.matches[0]!.cfg.format).toBe('test');
      expect(out.data.matches[0]!.events.some((e) => e.t === 'declare')).toBe(true);
    }
  });
});
