import { replay, type MatchState } from './innings';
import { computeResult } from './result';
import { isSolo, sideName, sideOf, type MatchConfig, type MatchRecord, type Side } from './types';

export interface PlayerMatchStats {
  name: string;
  side: Side | null;
  batted: boolean;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
  how: string;
  bowled: boolean;
  bBalls: number;
  bRuns: number;
  wickets: number;
  maidens: number;
  dots: number;
  catches: number;
  runouts: number;
  stumpings: number;
  soRuns: number;
  soBalls: number;
  soWickets: number;
}

function blank(name: string, side: Side | null): PlayerMatchStats {
  return {
    name,
    side,
    batted: false,
    runs: 0,
    balls: 0,
    fours: 0,
    sixes: 0,
    out: false,
    how: '',
    bowled: false,
    bBalls: 0,
    bRuns: 0,
    wickets: 0,
    maidens: 0,
    dots: 0,
    catches: 0,
    runouts: 0,
    stumpings: 0,
    soRuns: 0,
    soBalls: 0,
    soWickets: 0,
  };
}

/** Per-player stats for one match. Super over numbers are kept apart from the main innings. */
export function matchPlayerStats(cfg: MatchConfig, ms: MatchState): Record<string, PlayerMatchStats> {
  const out: Record<string, PlayerMatchStats> = {};
  const get = (n: string) => (out[n] ??= blank(n, sideOf(cfg, n)));
  for (const n of [...cfg.squads.A, ...cfg.squads.B]) get(n);
  for (const st of ms.innings) {
    for (const b of st.batters) {
      const p = get(b.name);
      if (st.isSuper) {
        p.soRuns += b.runs;
        p.soBalls += b.balls;
      } else {
        p.batted = true;
        p.runs += b.runs;
        p.balls += b.balls;
        p.fours += b.fours;
        p.sixes += b.sixes;
        p.out = b.out;
        p.how = b.out ? b.how : b.retired === 'hurt' ? 'retired hurt' : 'not out';
      }
    }
    for (const bw of st.bowlers) {
      const p = get(bw.name);
      if (st.isSuper) {
        p.soWickets += bw.wickets;
      } else {
        p.bowled = true;
        p.bBalls += bw.balls;
        p.bRuns += bw.runs;
        p.wickets += bw.wickets;
        p.maidens += bw.maidens;
        p.dots += bw.dots;
      }
    }
    if (!st.isSuper) {
      for (const [name, f] of Object.entries(st.fielding)) {
        const p = get(name);
        p.catches += f.catches;
        p.runouts += f.runouts;
        p.stumpings += f.stumpings;
      }
    }
  }
  return out;
}

/**
 * A bicchu plays for both teams, so each team he took part for is a separate appearance:
 * batting or bowling/fielding for one team = 1 match, for both teams = 2 matches.
 */
export function bicchuStints(cfg: MatchConfig, ms: MatchState): PlayerMatchStats[] {
  const name = cfg.bicchu;
  if (!name) return [];
  const out: PlayerMatchStats[] = [];
  for (const side of ['A', 'B'] as const) {
    const p = blank(name, side);
    let played = false;
    for (const st of ms.innings) {
      if (st.isSuper) continue;
      if (st.battingSide === side) {
        const b = st.batters.find((x) => x.name === name);
        if (b) {
          played = true;
          p.batted = true;
          p.runs += b.runs;
          p.balls += b.balls;
          p.fours += b.fours;
          p.sixes += b.sixes;
          p.out = b.out;
          p.how = b.out ? b.how : b.retired === 'hurt' ? 'retired hurt' : 'not out';
        }
      } else {
        const bw = st.bowlers.find((x) => x.name === name);
        if (bw) {
          played = true;
          p.bowled = true;
          p.bBalls += bw.balls;
          p.bRuns += bw.runs;
          p.wickets += bw.wickets;
          p.maidens += bw.maidens;
          p.dots += bw.dots;
        }
        const f = st.fielding[name];
        if (f) {
          played = true;
          p.catches += f.catches;
          p.runouts += f.runouts;
          p.stumpings += f.stumpings;
        }
      }
    }
    if (played) out.push(p);
  }
  return out;
}

export interface MvpBreakdown {
  total: number;
  batting: number;
  bowling: number;
  fielding: number;
}

/** What an average ball and an average wicket were worth in THIS match. Points are measured against it, so a fast 25 in a low-scoring game beats a slow 25 in a high-scoring one. */
export interface MvpPar {
  /** runs per legal ball over the whole match */
  rpb: number;
  /** runs the match produced per wicket */
  runsPerWicket: number;
  /** runs each side scored (for "carried the innings") */
  teamRuns: Partial<Record<Side, number>>;
}
export const DEFAULT_PAR: MvpPar = { rpb: 1.2, runsPerWicket: 20, teamRuns: {} };

export function matchPar(ms: MatchState): MvpPar {
  let runs = 0, balls = 0, wkts = 0;
  const teamRuns: Partial<Record<Side, number>> = {};
  for (const st of ms.innings) {
    if (st.isSuper) continue;
    runs += st.runs;
    balls += st.balls;
    wkts += st.wickets;
    teamRuns[st.battingSide] = (teamRuns[st.battingSide] ?? 0) + st.runs;
  }
  if (balls < 6) return DEFAULT_PAR;
  return { rpb: runs / balls, runsPerWicket: wkts > 0 ? runs / wkts : Math.max(18, runs / 2), teamRuns };
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/**
 * Impact based points. Nobody gets anything for being on the winning side: only what the player did, measured against the match itself.
 *  - batting: runs + boundary bonus, plus/minus how far the runs were above or below what the balls were worth, plus a bonus for carrying the innings
 *  - bowling: wickets, plus/minus runs saved or leaked against the match rate, dots and maidens
 *  - fielding: catches, run outs, stumpings, scaled to the value of a wicket in this match
 */
export function mvpBreakdown(p: PlayerMatchStats, par: MvpPar = DEFAULT_PAR): MvpBreakdown {
  const rpb = clamp(par.rpb, 0.5, 3);
  const wicketValue = clamp(par.runsPerWicket * 0.9, 12, 26);

  let batting = 0;
  if (p.batted && (p.balls > 0 || p.runs > 0)) {
    batting = p.runs + p.fours + p.sixes * 2;
    batting += clamp((p.runs - p.balls * rpb) * 0.4, -8, 14);
    const team = p.side ? par.teamRuns[p.side] ?? 0 : 0;
    if (team > 0 && p.runs >= 15) {
      const share = p.runs / team;
      if (share >= 0.6) batting += 7;
      else if (share >= 0.4) batting += 4;
    }
    if (p.out && p.runs === 0 && p.balls > 0) batting -= 5;
  }

  let bowling = 0;
  if (p.bowled || p.bBalls > 0) {
    bowling = p.wickets * wicketValue + p.dots * 0.3 + p.maidens * 8;
    bowling += clamp((rpb * p.bBalls - p.bRuns) * 0.7, -10, 14);
  }

  const fielding = p.catches * wicketValue * 0.4 + p.runouts * wicketValue * 0.5 + p.stumpings * wicketValue * 0.5;
  const r = (n: number) => Math.round(n * 10) / 10;
  return { total: r(batting + bowling + fielding), batting: r(batting), bowling: r(bowling), fielding: r(fielding) };
}

export interface MvpEntry {
  name: string;
  stats: PlayerMatchStats;
  points: MvpBreakdown;
}

export function rankMvp(cfg: MatchConfig, ms: MatchState): MvpEntry[] {
  const stats = matchPlayerStats(cfg, ms);
  const par = matchPar(ms);
  return Object.values(stats)
    .filter((p) => p.batted || p.bowled || p.catches || p.runouts || p.stumpings)
    .map((p) => ({ name: p.name, stats: p, points: mvpBreakdown(p, par) }))
    .sort((a, b) => b.points.total - a.points.total || b.stats.wickets - a.stats.wickets || b.stats.runs - a.stats.runs);
}

export interface Potm {
  name: string;
  mode: 'auto' | 'manual';
  entry: MvpEntry | undefined;
}

export function playerOfMatch(cfg: MatchConfig, ms: MatchState): Potm | null {
  const ranking = rankMvp(cfg, ms);
  if (cfg.potmMode === 'manual' && cfg.potmManual) {
    return { name: cfg.potmManual, mode: 'manual', entry: ranking.find((r) => r.name === cfg.potmManual) };
  }
  const top = ranking[0];
  return top ? { name: top.name, mode: 'auto', entry: top } : null;
}

// ---------- career ----------

export interface Career {
  name: string;
  matches: number;
  batInns: number;
  notOuts: number;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  hs: number;
  hsNotOut: boolean;
  thirties: number;
  fifties: number;
  hundreds: number;
  ducks: number;
  bowlInns: number;
  bBalls: number;
  bRuns: number;
  wickets: number;
  maidens: number;
  bestW: number;
  bestR: number;
  catches: number;
  runouts: number;
  stumpings: number;
  mvp: number;
  mvpAwards: number;
  form: { matchId: string; runs: number; out: boolean }[];
  avg: number;
  sr: number;
  econ: number;
  bowlAvg: number;
}

const newCareer = (name: string): Career => ({
  name,
  matches: 0,
  batInns: 0,
  notOuts: 0,
  runs: 0,
  balls: 0,
  fours: 0,
  sixes: 0,
  hs: 0,
  hsNotOut: false,
  thirties: 0,
  fifties: 0,
  hundreds: 0,
  ducks: 0,
  bowlInns: 0,
  bBalls: 0,
  bRuns: 0,
  wickets: 0,
  maidens: 0,
  bestW: 0,
  bestR: 0,
  catches: 0,
  runouts: 0,
  stumpings: 0,
  mvp: 0,
  mvpAwards: 0,
  form: [],
  avg: 0,
  sr: 0,
  econ: 0,
  bowlAvg: 0,
});

export function buildCareer(records: MatchRecord[]): Record<string, Career> {
  const out: Record<string, Career> = {};
  const sorted = [...records].sort((a, b) => a.cfg.createdAt - b.cfg.createdAt);
  for (const rec of sorted) {
    const ms = replay(rec.cfg, rec.events);
    if (!ms.innings.some((i) => i.started && !i.isSuper && i.balls > 0)) continue;
    const stats = matchPlayerStats(rec.cfg, ms);
    const potm = rec.cfg.status === 'completed' ? playerOfMatch(rec.cfg, ms) : null;
    const rank = rankMvp(rec.cfg, ms);
    const seenPts = new Set<string>();
    const list = Object.values(stats).flatMap((x) => (x.name === rec.cfg.bicchu ? bicchuStints(rec.cfg, ms) : [x]));
    for (const p of list) {
      if (!p.side && p.name !== rec.cfg.bicchu && !isSolo(rec.cfg)) continue;
      const c = (out[p.name] ??= newCareer(p.name));
      c.matches += 1;
      if (p.batted) {
        c.batInns += 1;
        if (!p.out) c.notOuts += 1;
        c.runs += p.runs;
        c.balls += p.balls;
        c.fours += p.fours;
        c.sixes += p.sixes;
        if (p.runs > c.hs || (p.runs === c.hs && !p.out)) {
          c.hs = p.runs;
          c.hsNotOut = !p.out;
        }
        if (p.runs >= 100) c.hundreds += 1;
        else if (p.runs >= 50) c.fifties += 1;
        else if (p.runs >= 30) c.thirties += 1;
        if (p.runs === 0 && p.out) c.ducks += 1;
        c.form.push({ matchId: rec.cfg.id, runs: p.runs, out: p.out });
      }
      if (p.bowled && p.bBalls > 0) {
        c.bowlInns += 1;
        c.bBalls += p.bBalls;
        c.bRuns += p.bRuns;
        c.wickets += p.wickets;
        c.maidens += p.maidens;
        if (p.wickets > c.bestW || (p.wickets === c.bestW && p.wickets > 0 && p.bRuns < c.bestR)) {
          c.bestW = p.wickets;
          c.bestR = p.bRuns;
        }
      }
      c.catches += p.catches;
      c.runouts += p.runouts;
      c.stumpings += p.stumpings;
      if (!seenPts.has(p.name)) {
        seenPts.add(p.name);
        c.mvp += rank.find((r) => r.name === p.name)?.points.total ?? 0;
        if (potm && potm.name === p.name) c.mvpAwards += 1;
      }
    }
  }
  for (const c of Object.values(out)) {
    const dismissals = c.batInns - c.notOuts;
    c.avg = dismissals > 0 ? c.runs / dismissals : c.runs;
    c.sr = c.balls > 0 ? (c.runs / c.balls) * 100 : 0;
    c.econ = c.bBalls > 0 ? c.bRuns / (c.bBalls / 6) : 0;
    c.bowlAvg = c.wickets > 0 ? c.bRuns / c.wickets : 0;
    c.mvp = Math.round(c.mvp * 10) / 10;
  }
  return out;
}

// ---------- head to head ----------

export interface TeamH2H {
  played: number;
  winsX: number;
  winsY: number;
  ties: number;
  runsX: number;
  runsY: number;
  last: { matchId: string; text: string; date: number } | null;
  history: { matchId: string; text: string; date: number; winner: string }[];
}

export function teamHeadToHead(records: MatchRecord[], x: string, y: string): TeamH2H {
  const res: TeamH2H = { played: 0, winsX: 0, winsY: 0, ties: 0, runsX: 0, runsY: 0, last: null, history: [] };
  const sorted = [...records].sort((a, b) => b.cfg.createdAt - a.cfg.createdAt);
  for (const rec of sorted) {
    const { cfg } = rec;
    if (isSolo(cfg)) continue;
    const pair = [cfg.teamA, cfg.teamB];
    if (!(pair.includes(x) && pair.includes(y))) continue;
    const ms = replay(cfg, rec.events);
    const r = computeResult(cfg, ms);
    if (!r.done) continue;
    res.played += 1;
    for (const st of ms.innings.filter((i) => !i.isSuper)) {
      const team = sideName(cfg, st.battingSide);
      if (team === x) res.runsX += st.runs;
      else if (team === y) res.runsY += st.runs;
    }
    let winner = r.winType === 'draw' ? 'Drawn' : 'Tied';
    if (r.winner === 'A' || r.winner === 'B') {
      winner = sideName(cfg, r.winner);
      if (winner === x) res.winsX += 1;
      else res.winsY += 1;
    } else res.ties += 1;
    res.history.push({ matchId: cfg.id, text: r.text, date: cfg.createdAt, winner });
    res.last ??= { matchId: cfg.id, text: r.text, date: cfg.createdAt };
  }
  return res;
}

export interface PlayerH2H {
  played: number;
  winsX: number;
  winsY: number;
  /** Times each player scored more runs in matches they both played. */
  moreRunsX: number;
  moreRunsY: number;
  runsX: number;
  runsY: number;
  wicketsX: number;
  wicketsY: number;
}

/** Compares two players across the matches where both appeared. */
export function playerHeadToHead(records: MatchRecord[], x: string, y: string): PlayerH2H {
  const r: PlayerH2H = { played: 0, winsX: 0, winsY: 0, moreRunsX: 0, moreRunsY: 0, runsX: 0, runsY: 0, wicketsX: 0, wicketsY: 0 };
  for (const rec of records) {
    const ms = replay(rec.cfg, rec.events);
    const stats = matchPlayerStats(rec.cfg, ms);
    const px = stats[x];
    const py = stats[y];
    if (!px?.side || !py?.side) continue;
    if (!(px.batted || px.bowled) || !(py.batted || py.bowled)) continue;
    r.played += 1;
    r.runsX += px.runs;
    r.runsY += py.runs;
    r.wicketsX += px.wickets;
    r.wicketsY += py.wickets;
    if (px.runs > py.runs) r.moreRunsX += 1;
    else if (py.runs > px.runs) r.moreRunsY += 1;
    const res = computeResult(rec.cfg, ms);
    if (res.done && (res.winner === 'A' || res.winner === 'B')) {
      if (res.winner === px.side) r.winsX += 1;
      if (res.winner === py.side) r.winsY += 1;
    }
  }
  return r;
}

export interface TeamRecord {
  team: string;
  played: number;
  won: number;
  lost: number;
  tied: number;
}

export function teamRecords(records: MatchRecord[]): TeamRecord[] {
  const map = new Map<string, TeamRecord>();
  const get = (t: string) => {
    let r = map.get(t);
    if (!r) {
      r = { team: t, played: 0, won: 0, lost: 0, tied: 0 };
      map.set(t, r);
    }
    return r;
  };
  for (const rec of records) {
    const ms = replay(rec.cfg, rec.events);
    const r = computeResult(rec.cfg, ms);
    if (!r.done || rec.cfg.noResult || isSolo(rec.cfg)) continue;
    const a = get(rec.cfg.teamA);
    const b = get(rec.cfg.teamB);
    a.played += 1;
    b.played += 1;
    if (r.winner === 'A') {
      a.won += 1;
      b.lost += 1;
    } else if (r.winner === 'B') {
      b.won += 1;
      a.lost += 1;
    } else {
      a.tied += 1;
      b.tied += 1;
    }
  }
  return [...map.values()];
}
