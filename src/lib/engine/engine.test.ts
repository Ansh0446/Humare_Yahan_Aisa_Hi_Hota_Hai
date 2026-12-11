import { describe, expect, it } from 'vitest';
import { availableBatters, bowlerStatus, replay, undoLast, wicketAllowed } from './innings';
import { computeResult } from './result';
import { buildCareer, mvpBreakdown, playerHeadToHead, playerOfMatch, teamHeadToHead, type PlayerMatchStats } from './stats';
import { simulateMatch } from './sim';
import { knockoutFixtures, leagueFixtures, pointsTable, resolveFixtures, type Tournament } from './tournament';
import type { BallEv, Ev, MatchConfig, MatchRecord, Rules } from './types';

const names = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i + 1}`);

function mk(over: Partial<MatchConfig> = {}, rules: Partial<Rules> = {}, size = 5): MatchConfig {
  return {
    id: 'm1',
    createdAt: 1,
    teamA: 'Team A',
    teamB: 'Team B',
    squads: { A: names('A', size), B: names('B', size) },
    captains: {},
    keepers: {},
    overs: 2,
    rules: { lastManStands: false, oneTipOneHand: false, bowlerLimit: 0, ...rules },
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
const start = (inn = 1, striker = 'A1', non = 'A2', bowler = 'B1'): Ev => ({ t: 'start', inn, striker, nonStriker: non, bowler });
const ball = (kind: BallEv['kind'], runs = 0, wicket?: BallEv['wicket'], inn = 1): BallEv => ({ t: 'ball', inn, kind, runs, wicket });
const run = (r: number, inn = 1) => ball('run', r, undefined, inn);

/** Plays scripted balls, filling in new batters / bowlers automatically. */
function drive(cfg: MatchConfig, events: Ev[], inn: number, balls: BallEv[]) {
  for (const b of balls) {
    const ms = replay(cfg, events);
    const st = ms.byInn[inn]!;
    if (st.finished) return;
    if (st.needBatter) events.push({ t: 'newBatter', inn, name: availableBatters(cfg, st, ms.squads)[0]! });
    if (st.needBowler) {
      const pool = ms.squads[st.bowlingSide];
      events.push({ t: 'newBowler', inn, name: pool.find((n) => bowlerStatus(cfg, st, n) === 'ok')! });
    }
    events.push(b);
  }
}
const inn1 = (cfg: MatchConfig, events: Ev[]) => replay(cfg, events).byInn[1]!;

describe('strike rotation', () => {
  it('rotates on odd runs and at the end of the over', () => {
    const cfg = mk();
    const ev: Ev[] = [start(), run(1)];
    expect(inn1(cfg, ev).striker).toBe('A2');
    ev.push(run(2));
    expect(inn1(cfg, ev).striker).toBe('A2');
    ev.push(run(0), run(0), run(0), run(0));
    const st = inn1(cfg, ev);
    expect(st.balls).toBe(6);
    expect(st.striker).toBe('A1');
    expect(st.needBowler).toBe(true);
    expect(st.runs).toBe(3);
  });
  it('does not allow the same bowler to bowl back-to-back overs', () => {
    const cfg = mk();
    const ev: Ev[] = [start(), ...Array.from({ length: 6 }, () => run(0))];
    const st = inn1(cfg, ev);
    expect(bowlerStatus(cfg, st, 'B1')).toBe('consecutive');
    expect(bowlerStatus(cfg, st, 'B2')).toBe('ok');
  });
  it('counts a maiden only for six dots by one bowler', () => {
    const cfg = mk();
    const ev: Ev[] = [start(), ...Array.from({ length: 6 }, () => run(0))];
    expect(inn1(cfg, ev).bowlers[0]!.maidens).toBe(1);
    const ev2: Ev[] = [start(), run(0), run(0), run(0), run(0), run(0), run(1)];
    expect(inn1(cfg, ev2).bowlers[0]!.maidens).toBe(0);
  });
});

describe('extras', () => {
  it('wide is not a legal ball and adds the penalty plus extra runs', () => {
    const cfg = mk();
    const st = inn1(cfg, [start(), ball('wd', 0)]);
    expect(st.runs).toBe(1);
    expect(st.balls).toBe(0);
    expect(st.extras.wd).toBe(1);
    expect(st.batters[0]!.balls).toBe(0);
    expect(st.bowlers[0]!.runs).toBe(1);
    const st2 = inn1(cfg, [start(), ball('wd', 1)]);
    expect(st2.runs).toBe(2);
    expect(st2.striker).toBe('A2');
  });
  it('wide penalty is configurable', () => {
    const cfg = mk({ wideRuns: 2 });
    expect(inn1(cfg, [start(), ball('wd', 0)]).runs).toBe(2);
  });
  it('no-ball: runs off the bat go to the batter, ball is faced, next ball is a free hit', () => {
    const cfg = mk();
    const st = inn1(cfg, [start(), ball('nb', 2)]);
    expect(st.runs).toBe(3);
    expect(st.balls).toBe(0);
    expect(st.batters[0]!.runs).toBe(2);
    expect(st.batters[0]!.balls).toBe(1);
    expect(st.freeHit).toBe(true);
    expect(st.extras.nb).toBe(1);
  });
  it('free hit: only a run out counts, and it ends after the next legal ball', () => {
    const cfg = mk();
    const ev: Ev[] = [start(), ball('nb', 0), ball('run', 0, { type: 'Bowled', out: 'A1' })];
    let st = inn1(cfg, ev);
    expect(st.wickets).toBe(0);
    expect(st.freeHit).toBe(false);
    ev.push(ball('nb', 0), ball('wd', 0), ball('run', 1, { type: 'Run out', out: 'A2', fielder: 'B3' }));
    st = inn1(cfg, ev);
    expect(st.wickets).toBe(1);
    expect(st.batters.find((b) => b.name === 'A2')!.how).toBe('run out (B3)');
  });
  it('byes and leg-byes go to extras, not the batter or bowler', () => {
    const cfg = mk();
    const st = inn1(cfg, [start(), ball('bye', 2), ball('lb', 1)]);
    expect(st.runs).toBe(3);
    expect(st.extras.b).toBe(2);
    expect(st.extras.lb).toBe(1);
    expect(st.batters[0]!.runs).toBe(0);
    expect(st.batters[0]!.balls).toBe(2);
    expect(st.bowlers[0]!.runs).toBe(0);
    expect(st.bowlers[0]!.balls).toBe(2);
    expect(st.striker).toBe('A2');
  });
  it('penalty runs are not a ball and do not change the strike', () => {
    const cfg = mk();
    const st = inn1(cfg, [start(), ball('pen', 5)]);
    expect(st.runs).toBe(5);
    expect(st.balls).toBe(0);
    expect(st.extras.pen).toBe(5);
    expect(st.striker).toBe('A1');
  });
});

describe('wickets', () => {
  it('bowled: records the dismissal, the fall of wicket, and asks for a new batter', () => {
    const cfg = mk();
    const ev: Ev[] = [start(), run(1), run(0), ball('run', 0, { type: 'Bowled', out: 'A2' })];
    let st = inn1(cfg, ev);
    expect(st.wickets).toBe(1);
    expect(st.needBatter).toBe(true);
    expect(st.fow[0]).toMatchObject({ score: 1, wicket: 1, player: 'A2', over: '0.3' });
    expect(st.bowlers[0]!.wickets).toBe(1);
    expect(st.batters.find((b) => b.name === 'A2')!.how).toBe('b B1');
    ev.push({ t: 'newBatter', inn: 1, name: 'A3' });
    st = inn1(cfg, ev);
    expect(st.striker).toBe('A3');
    expect(st.nonStriker).toBe('A1');
    expect(st.needBatter).toBe(false);
  });
  it('caught and caught-and-bowled text and fielding credit', () => {
    const cfg = mk();
    let st = inn1(cfg, [start(), ball('run', 0, { type: 'Caught', out: 'A1', fielder: 'B2' })]);
    expect(st.batters[0]!.how).toBe('c B2 b B1');
    expect(st.fielding['B2']!.catches).toBe(1);
    st = inn1(cfg, [start(), ball('run', 0, { type: 'Caught', out: 'A1', fielder: 'B1' })]);
    expect(st.batters[0]!.how).toBe('c & b B1');
  });
  it('caught behind and stumped name the keeper chosen at the time, and credit the keeper', () => {
    const cfg = mk();
    let st = inn1(cfg, [start(), ball('run', 0, { type: 'Caught behind', out: 'A1', fielder: 'B3' })]);
    expect(st.batters[0]!.how).toBe('c †B3 b B1');
    expect(st.fielding['B3']!.catches).toBe(1);
    expect(st.bowlers[0]!.wickets).toBe(1);
    st = inn1(cfg, [start(), ball('run', 0, { type: 'Stumped', out: 'A1', fielder: 'B2' })]);
    expect(st.batters[0]!.how).toBe('st †B2 b B1');
    expect(st.fielding['B2']!.stumpings).toBe(1);
  });
  it('caught behind is not allowed on a wide or on a free hit', () => {
    expect(wicketAllowed('wd', 'Caught behind', false)).toBe(false);
    expect(wicketAllowed('wd', 'Stumped', false)).toBe(true);
    expect(wicketAllowed('run', 'Caught behind', true)).toBe(false);
    expect(wicketAllowed('run', 'Caught behind', false)).toBe(true);
  });
  it('run out: bowler gets no wicket, new batter takes the vacated end', () => {
    const cfg = mk();
    const ev: Ev[] = [start(), ball('run', 1, { type: 'Run out', out: 'A1', fielder: 'B3' })];
    let st = inn1(cfg, ev);
    expect(st.runs).toBe(1);
    expect(st.bowlers[0]!.wickets).toBe(0);
    expect(st.striker).toBe('A2');
    expect(st.nonStriker).toBeNull();
    ev.push({ t: 'newBatter', inn: 1, name: 'A3' });
    st = inn1(cfg, ev);
    expect(st.nonStriker).toBe('A3');
    expect(st.striker).toBe('A2');
  });
  it('wicket on the last ball of an over: the new batter is the non-striker', () => {
    const cfg = mk();
    const ev: Ev[] = [start(), run(0), run(0), run(0), run(0), run(0), ball('run', 0, { type: 'Bowled', out: 'A1' })];
    let st = inn1(cfg, ev);
    expect(st.striker).toBe('A2');
    expect(st.nonStriker).toBeNull();
    ev.push({ t: 'newBatter', inn: 1, name: 'A3' });
    st = inn1(cfg, ev);
    expect(st.striker).toBe('A2');
    expect(st.nonStriker).toBe('A3');
  });
  it('a wicket type that is not allowed on that delivery is ignored', () => {
    const cfg = mk();
    expect(inn1(cfg, [start(), ball('wd', 0, { type: 'Bowled', out: 'A1' })]).wickets).toBe(0);
    expect(inn1(cfg, [start(), ball('wd', 0, { type: 'Stumped', out: 'A1', fielder: 'B2' })]).wickets).toBe(1);
  });
  it('retire hurt is not a wicket; retire out is', () => {
    const cfg = mk();
    const ev: Ev[] = [start(), { t: 'retire', inn: 1, batter: 'A1', kind: 'hurt' }];
    let st = inn1(cfg, ev);
    expect(st.wickets).toBe(0);
    expect(st.needBatter).toBe(true);
    ev.push({ t: 'newBatter', inn: 1, name: 'A3' });
    ev.push({ t: 'retire', inn: 1, batter: 'A2', kind: 'out' });
    st = inn1(cfg, ev);
    expect(st.wickets).toBe(1);
    expect(st.fow[0]!.player).toBe('A2');
    expect(availableBatters(cfg, st, replay(cfg, ev).squads)).toContain('A1');
  });
});

describe('gully rule: last man stands', () => {
  const script = (cfg: MatchConfig) => {
    const ev: Ev[] = [start(1, 'A1', 'A2'), ball('run', 0, { type: 'Bowled', out: 'A1' }), { t: 'newBatter', inn: 1, name: 'A3' }];
    ev.push(ball('run', 0, { type: 'Bowled', out: 'A3' }));
    return { ev, st: inn1(cfg, ev) };
  };
  it('with the rule on, the last batsman bats alone and strike never changes', () => {
    const cfg = mk({}, { lastManStands: true }, 3);
    const { ev, st } = script(cfg);
    expect(st.wickets).toBe(2);
    expect(st.finished).toBe(false);
    expect(st.lone).toBe(true);
    expect(st.striker).toBe('A2');
    expect(st.nonStriker).toBeNull();
    expect(st.needBatter).toBe(false);
    ev.push(run(1), run(3));
    const s2 = inn1(cfg, ev);
    expect(s2.striker).toBe('A2');
    expect(s2.runs).toBe(4);
    ev.push(run(0), run(0), run(0), run(0));
    expect(inn1(cfg, ev).striker).toBe('A2');
    ev.push({ t: 'newBowler', inn: 1, name: 'B2' }, ball('run', 0, { type: 'Bowled', out: 'A2' }));
    const done = inn1(cfg, ev);
    expect(done.wickets).toBe(3);
    expect(done.finished).toBe(true);
    expect(done.finishReason).toBe('allout');
  });
  it('without the rule the innings ends when one batsman is left', () => {
    const cfg = mk({}, { lastManStands: false }, 3);
    const { st } = script(cfg);
    expect(st.wickets).toBe(2);
    expect(st.finished).toBe(true);
    expect(st.finishReason).toBe('allout');
  });
});

describe('gully rule: one tip one hand', () => {
  it('records the dismissal with a 1T1H marker and credits the catch', () => {
    const cfg = mk({}, { oneTipOneHand: true });
    const st = inn1(cfg, [start(), ball('run', 0, { type: 'Caught (1T1H)', out: 'A1', fielder: 'B4' })]);
    expect(st.batters[0]!.how).toBe('c B4 b B1 (1T1H)');
    expect(st.fielding['B4']!.catches).toBe(1);
    expect(st.bowlers[0]!.wickets).toBe(1);
  });
});

describe('gully rule: bowler limit', () => {
  it('blocks a bowler after the over limit and none when there is no limit', () => {
    const limited = mk({ overs: 5 }, { bowlerLimit: 1 });
    const six = Array.from({ length: 6 }, () => run(1));
    const st = inn1(limited, [start(), ...six]);
    expect(bowlerStatus(limited, st, 'B1')).toBe('limit');
    expect(bowlerStatus(limited, st, 'B2')).toBe('ok');
    const free = mk({ overs: 5 }, { bowlerLimit: 0 });
    const st2 = inn1(free, [start(), ...six]);
    expect(bowlerStatus(free, st2, 'B1')).toBe('consecutive');
  });
  it('counts a part-over by a bowler towards the limit', () => {
    const cfg = mk({ overs: 5 }, { bowlerLimit: 1 });
    const ev: Ev[] = [start(), run(0), run(0), run(0), { t: 'newBowler', inn: 1, name: 'B2' }, run(0), run(0), run(0)];
    const st = inn1(cfg, ev);
    expect(st.bowlers.find((b) => b.name === 'B1')!.balls).toBe(3);
    expect(st.bowlers.find((b) => b.name === 'B2')!.balls).toBe(3);
    expect(st.bowlers[0]!.maidens).toBe(0);
  });
});

describe('undo', () => {
  it('removes the last ball with its follow-up picks', () => {
    const ev: Ev[] = [start(), run(1), ball('run', 0, { type: 'Bowled', out: 'A2' }), { t: 'newBatter', inn: 1, name: 'A3' }];
    const after = undoLast(ev);
    expect(after).toHaveLength(2);
    expect(inn1(mk(), after).wickets).toBe(0);
    expect(undoLast(undoLast(after))).toHaveLength(1);
    expect(undoLast([start()])).toHaveLength(1);
  });
});

describe('overs and squad changes mid-match', () => {
  it('changing overs updates the limit; adding players raises the wicket count', () => {
    const cfg = mk({ overs: 2 });
    const ev: Ev[] = [start(), { t: 'setOvers', inn: 1, overs: 4 }];
    expect(inn1(cfg, ev).oversLimit).toBe(4);
    expect(inn1(cfg, ev).maxWickets).toBe(4);
    ev.push({ t: 'squad', inn: 1, side: 'A', name: 'A6', op: 'add' });
    expect(inn1(cfg, ev).maxWickets).toBe(5);
    ev.push({ t: 'squad', inn: 1, side: 'A', name: 'A6', op: 'remove' });
    expect(inn1(cfg, ev).maxWickets).toBe(4);
  });
});

describe('results', () => {
  const one = (extra: Partial<MatchConfig> = {}) => mk({ overs: 1, ...extra });
  it('chasing team wins by wickets', () => {
    const cfg = one();
    const ev: Ev[] = [start(1)];
    drive(cfg, ev, 1, [1, 1, 1, 1, 1, 1].map((r) => run(r)));
    ev.push({ t: 'start', inn: 2, striker: 'B1', nonStriker: 'B2', bowler: 'A1' });
    drive(cfg, ev, 2, [run(4, 2), run(4, 2)]);
    const ms = replay(cfg, ev);
    expect(ms.byInn[2]!.target).toBe(7);
    expect(ms.byInn[2]!.finishReason).toBe('chased');
    const r = computeResult(cfg, ms);
    expect(r.text).toBe('Team B won by 4 wickets');
    expect(r.winner).toBe('B');
  });
  it('defending team wins by runs', () => {
    const cfg = one();
    const ev: Ev[] = [start(1)];
    drive(cfg, ev, 1, [1, 1, 1, 1, 1, 1].map((r) => run(r)));
    ev.push({ t: 'start', inn: 2, striker: 'B1', nonStriker: 'B2', bowler: 'A1' });
    drive(cfg, ev, 2, [1, 1, 1, 0, 0, 0].map((r) => run(r, 2)));
    expect(computeResult(cfg, replay(cfg, ev)).text).toBe('Team A won by 3 runs');
  });
  it('tie, then a super over decides it', () => {
    const cfg = one({
      superOvers: [{ first: 'B', trio: { A: ['A1', 'A2', 'A3'], B: ['B1', 'B2', 'B3'] }, bowler: { A: 'A4', B: 'B4' } }],
    });
    const ev: Ev[] = [start(1)];
    drive(cfg, ev, 1, [1, 1, 1, 1, 1, 1].map((r) => run(r)));
    ev.push({ t: 'start', inn: 2, striker: 'B1', nonStriker: 'B2', bowler: 'A1' });
    drive(cfg, ev, 2, [1, 1, 1, 1, 1, 1].map((r) => run(r, 2)));
    let r = computeResult(cfg, replay(cfg, ev));
    expect(r.text).toBe('Match tied');
    expect(r.superOverAvailable).toBe(true);
    ev.push({ t: 'start', inn: 3, striker: 'B1', nonStriker: 'B2', bowler: 'A4' });
    drive(cfg, ev, 3, [6, 6, 0, 0, 0, 0].map((x) => run(x, 3)));
    ev.push({ t: 'start', inn: 4, striker: 'A1', nonStriker: 'A2', bowler: 'B4' });
    drive(cfg, ev, 4, [4, 4, 0, 0, 0, 0].map((x) => run(x, 4)));
    const ms = replay(cfg, ev);
    r = computeResult(cfg, ms);
    expect(r.text).toBe('Team B won the super over');
    expect(r.done).toBe(true);
    expect(ms.byInn[3]!.maxWickets).toBe(2);
  });
  it('a super over innings ends at two wickets', () => {
    const cfg = one({ superOvers: [{ first: 'B', trio: { A: ['A1', 'A2', 'A3'], B: ['B1', 'B2', 'B3'] }, bowler: { A: 'A4', B: 'B4' } }] });
    const ev: Ev[] = [{ t: 'start', inn: 1, striker: 'A1', nonStriker: 'A2', bowler: 'B1' }];
    ev.push({ t: 'start', inn: 3, striker: 'B1', nonStriker: 'B2', bowler: 'A4' });
    drive(cfg, ev, 3, [ball('run', 0, { type: 'Bowled', out: 'B1' }, 3), ball('run', 0, { type: 'Bowled', out: 'B3' }, 3)]);
    const st = replay(cfg, ev).byInn[3]!;
    expect(st.wickets).toBe(2);
    expect(st.finished).toBe(true);
  });
  it('no-result matches are reported as such', () => {
    const cfg = one({ noResult: true });
    expect(computeResult(cfg, replay(cfg, [start()])).text).toBe('No result');
  });
});

describe('player of the match / MVP', () => {
  const stats = (o: Partial<PlayerMatchStats>): PlayerMatchStats => ({
    name: 'X', side: 'A', batted: false, runs: 0, balls: 0, fours: 0, sixes: 0, out: false, how: '', bowled: false,
    bBalls: 0, bRuns: 0, wickets: 0, maidens: 0, dots: 0, catches: 0, runouts: 0, stumpings: 0, soRuns: 0, soBalls: 0, soWickets: 0, ...o,
  });
  it('splits points into batting, bowling and fielding', () => {
    const b = mvpBreakdown(stats({ batted: true, runs: 40, balls: 20, fours: 4, sixes: 2, bowled: true, bBalls: 12, bRuns: 14, wickets: 2, dots: 10, maidens: 1, catches: 1 }));
    expect(b.batting).toBeGreaterThan(48);
    expect(b.bowling).toBeGreaterThan(40);
    expect(b.fielding).toBeGreaterThan(0);
    expect(b.total).toBeCloseTo(b.batting + b.bowling + b.fielding, 0);
  });
  it('penalises a duck', () => {
    expect(mvpBreakdown(stats({ batted: true, out: true, runs: 0, balls: 3 })).batting).toBeLessThan(-4);
  });
  it('auto picks the top performer; manual overrides it', () => {
    const cfg = mk({ overs: 1 });
    const ev: Ev[] = [start(1)];
    drive(cfg, ev, 1, [run(6), run(6), run(4), run(1), run(1), run(0)]);
    const ms = replay(cfg, ev);
    expect(playerOfMatch(cfg, ms)!.name).toBe('A1');
    const manual = { ...cfg, potmMode: 'manual' as const, potmManual: 'B3' };
    expect(playerOfMatch(manual, ms)).toMatchObject({ name: 'B3', mode: 'manual' });
  });
});

describe('career stats and head to head', () => {
  const recs = (): MatchRecord[] =>
    [1, 2, 3].map((i) => {
      const cfg = mk({ id: `m${i}`, createdAt: i, overs: 3, status: 'completed' });
      return { cfg, events: simulateMatch(cfg, i * 17) };
    });
  it('aggregates across matches', () => {
    const r = recs();
    const a1 = buildCareer(r)['A1']!;
    expect(a1.matches).toBe(3);
    const total = r.reduce((s, x) => s + (replay(x.cfg, x.events).byInn[1]!.batters.find((b) => b.name === 'A1')?.runs ?? 0), 0);
    expect(a1.runs).toBe(total);
    const h = teamHeadToHead(r, 'Team A', 'Team B');
    expect(h.played).toBe(3);
    expect(h.winsX + h.winsY + h.ties).toBe(3);
  });
  it('compares two players over the matches they both played', () => {
    const r = recs();
    const h = playerHeadToHead(r, 'A1', 'B1');
    expect(h.played).toBe(3);
    expect(h.moreRunsX + h.moreRunsY).toBeLessThanOrEqual(3);
    expect(playerHeadToHead(r, 'A1', 'Nobody').played).toBe(0);
  });
});

describe('engine invariants over random matches', () => {
  it('keeps runs, balls, wickets and extras consistent', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const rules = { lastManStands: seed % 2 === 0, oneTipOneHand: true, bowlerLimit: seed % 3 === 0 ? 2 : 0 };
      const cfg = mk({ overs: 4 }, rules, 5 + (seed % 3));
      const ms = replay(cfg, simulateMatch(cfg, seed * 7919));
      for (const st of ms.innings) {
        expect(st.finished).toBe(true);
        const bat = st.batters.reduce((s, b) => s + b.runs, 0);
        const ex = st.extras.wd + st.extras.nb + st.extras.b + st.extras.lb + st.extras.pen;
        expect(st.runs).toBe(bat + ex);
        expect(st.bowlers.reduce((s, b) => s + b.balls, 0)).toBe(st.balls);
        const charged = st.runs - st.extras.b - st.extras.lb - st.extras.pen;
        expect(st.bowlers.reduce((s, b) => s + b.runs, 0)).toBe(charged);
        expect(st.batters.filter((b) => b.out).length).toBe(st.wickets);
        expect(st.fow).toHaveLength(st.wickets);
        expect(st.balls).toBeLessThanOrEqual(cfg.overs * 6);
        expect(st.wickets).toBeLessThanOrEqual(st.maxWickets);
        expect(st.timeline.filter((t) => t.legal).length).toBe(st.balls);
      }
      expect(computeResult(cfg, ms).done).toBe(true);
    }
  });
});

describe('tournaments', () => {
  const t = (overs = 1): Tournament => ({
    id: 't1', name: 'Cup', format: 'league', teams: ['Team A', 'Team B'], overs, ptsWin: 2, ptsTie: 1, fixtures: [], createdAt: 1,
  });
  it('builds a round robin where everyone meets once', () => {
    const f = leagueFixtures(['a', 'b', 'c', 'd']);
    expect(f).toHaveLength(6);
    expect(new Set(f.map((x) => [x.a, x.b].sort().join('-'))).size).toBe(6);
    expect(new Set(f.map((x) => x.round)).size).toBe(3);
    expect(leagueFixtures(['a', 'b', 'c'])).toHaveLength(3);
  });
  it('builds a knockout bracket with byes', () => {
    expect(knockoutFixtures(['a', 'b', 'c', 'd'])).toHaveLength(3);
    const k = knockoutFixtures(['a', 'b', 'c', 'd', 'e']);
    expect(k).toHaveLength(7);
    expect(k.filter((x) => x.bye)).toHaveLength(3);
    expect(k[k.length - 1]!.label).toBe('Final');
    const resolved = resolveFixtures({ ...t(), format: 'knockout', teams: ['a', 'b', 'c', 'd', 'e'], fixtures: k }, []);
    expect(resolved.find((x) => x.bye && x.teamA === 'a')?.winner).toBe('a');
  });
  it('computes points and net run rate', () => {
    const cfg = mk({ overs: 1, tournamentId: 't1', fixtureId: 'f1', status: 'completed' });
    const ev: Ev[] = [start(1)];
    drive(cfg, ev, 1, [1, 1, 1, 1, 1, 1].map((r) => run(r)));
    ev.push({ t: 'start', inn: 2, striker: 'B1', nonStriker: 'B2', bowler: 'A1' });
    drive(cfg, ev, 2, [1, 1, 1, 0, 0, 0].map((r) => run(r, 2)));
    const rows = pointsTable(t(), [{ cfg, events: ev }]);
    expect(rows[0]).toMatchObject({ team: 'Team A', p: 1, w: 1, pts: 2 });
    expect(rows[0]!.nrr).toBeCloseTo(3, 5);
    expect(rows[1]).toMatchObject({ team: 'Team B', l: 1, pts: 0 });
    expect(rows[1]!.nrr).toBeCloseTo(-3, 5);
  });
  it('uses the full quota of overs when a side is bowled out', () => {
    const cfg = mk({ overs: 2, tournamentId: 't1', fixtureId: 'f1', status: 'completed' }, {}, 3);
    const ev: Ev[] = [start(1, 'A1', 'A2')];
    drive(cfg, ev, 1, [ball('run', 0, { type: 'Bowled', out: 'A1' }), ball('run', 0, { type: 'Bowled', out: 'A3' })]);
    ev.push({ t: 'start', inn: 2, striker: 'B1', nonStriker: 'B2', bowler: 'A1' });
    drive(cfg, ev, 2, [run(1, 2), run(1, 2)]);
    const a = pointsTable(t(2), [{ cfg, events: ev }]).find((r) => r.team === 'Team A')!;
    expect(a.nrr).toBeCloseTo(0 / 2 - 2 / (2 / 6), 5);
  });
});
