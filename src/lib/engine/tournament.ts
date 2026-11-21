import { replay, type MatchState } from './innings';
import { computeResult } from './result';
import { matchPlayerStats } from './stats';
import type { MatchRecord } from './types';

export interface Fixture {
  id: string;
  round: number;
  label: string;
  a: string | null;
  b: string | null;
  /** knockout: take the winner of this fixture */
  aFrom?: string | undefined;
  bFrom?: string | undefined;
  bye?: boolean | undefined;
}

export interface Tournament {
  id: string;
  name: string;
  format: 'league' | 'knockout';
  teams: string[];
  overs: number;
  ptsWin: number;
  ptsTie: number;
  fixtures: Fixture[];
  createdAt: number;
}

let counter = 0;
const fid = () => `f${Date.now().toString(36)}${(counter++).toString(36)}`;

/** Single round robin using the circle method. */
export function leagueFixtures(teams: string[]): Fixture[] {
  const list: (string | null)[] = [...teams];
  if (list.length % 2 === 1) list.push(null);
  const n = list.length;
  const rounds = n - 1;
  const fixtures: Fixture[] = [];
  for (let r = 0; r < rounds; r++) {
    for (let i = 0; i < n / 2; i++) {
      const a = list[i] ?? null;
      const b = list[n - 1 - i] ?? null;
      if (a && b) fixtures.push({ id: fid(), round: r + 1, label: `Round ${r + 1}`, a, b });
    }
    const last = list.pop() ?? null;
    list.splice(1, 0, last);
  }
  return fixtures;
}

function bracketOrder(size: number): number[] {
  let order = [1, 2];
  while (order.length < size) {
    const len = order.length * 2 + 1;
    order = order.flatMap((s) => [s, len - s]);
  }
  return order;
}

/** Seeded bracket; byes carry the top seeds straight through. */
export function knockoutFixtures(teams: string[]): Fixture[] {
  const n = teams.length;
  let size = 2;
  while (size < n) size *= 2;
  const seeds: (string | null)[] = Array.from({ length: size }, (_, i) => teams[i] ?? null);
  let current: { id: string; team: string | null }[] = bracketOrder(size).map((s) => ({ id: '', team: seeds[s - 1] ?? null }));
  const fixtures: Fixture[] = [];
  let round = 1;
  const totalRounds = Math.log2(size);
  while (current.length > 1) {
    const next: { id: string; team: string | null }[] = [];
    for (let i = 0; i < current.length; i += 2) {
      const x = current[i]!;
      const y = current[i + 1]!;
      const label =
        round === totalRounds ? 'Final' : round === totalRounds - 1 ? 'Semi-final' : round === totalRounds - 2 ? 'Quarter-final' : `Round ${round}`;
      const id = fid();
      const xReal = x.id === '' && x.team !== null;
      const yReal = y.id === '' && y.team !== null;
      const xEmpty = x.id === '' && x.team === null;
      const yEmpty = y.id === '' && y.team === null;
      const bye = (xReal && yEmpty) || (yReal && xEmpty);
      fixtures.push({
        id,
        round,
        label,
        a: x.id ? null : x.team,
        b: y.id ? null : y.team,
        aFrom: x.id || undefined,
        bFrom: y.id || undefined,
        bye: bye || undefined,
      });
      next.push({ id, team: null });
    }
    current = next;
    round += 1;
  }
  return fixtures;
}

export interface ResolvedFixture extends Fixture {
  teamA: string | null;
  teamB: string | null;
  record: MatchRecord | undefined;
  winner: string | null;
  played: boolean;
}

export function resolveFixtures(t: Tournament, records: MatchRecord[]): ResolvedFixture[] {
  const byFixture = new Map<string, MatchRecord>();
  for (const r of records) if (r.cfg.tournamentId === t.id && r.cfg.fixtureId) byFixture.set(r.cfg.fixtureId, r);
  const winners = new Map<string, string | null>();
  const out: ResolvedFixture[] = [];
  for (const f of t.fixtures) {
    const teamA = f.a ?? (f.aFrom ? (winners.get(f.aFrom) ?? null) : null);
    const teamB = f.b ?? (f.bFrom ? (winners.get(f.bFrom) ?? null) : null);
    const record = byFixture.get(f.id);
    let winner: string | null = null;
    let played = false;
    if (f.bye) {
      winner = teamA ?? teamB;
    } else if (record) {
      const ms = replay(record.cfg, record.events);
      const res = computeResult(record.cfg, ms);
      played = res.done;
      if (res.done && (res.winner === 'A' || res.winner === 'B')) {
        winner = res.winner === 'A' ? record.cfg.teamA : record.cfg.teamB;
      }
    }
    winners.set(f.id, winner);
    out.push({ ...f, teamA, teamB, record, winner, played });
  }
  return out;
}

export interface PointsRow {
  team: string;
  p: number;
  w: number;
  l: number;
  t: number;
  nr: number;
  pts: number;
  nrr: number;
}

function oversFaced(st: MatchState['innings'][number]) {
  const quota = st.oversLimit * 6;
  return (st.finishReason === 'allout' ? quota : st.balls) / 6;
}

export function pointsTable(t: Tournament, records: MatchRecord[]): PointsRow[] {
  const rows = new Map<string, PointsRow & { rf: number; of: number; ra: number; oa: number }>();
  const row = (team: string) => {
    let r = rows.get(team);
    if (!r) {
      r = { team, p: 0, w: 0, l: 0, t: 0, nr: 0, pts: 0, nrr: 0, rf: 0, of: 0, ra: 0, oa: 0 };
      rows.set(team, r);
    }
    return r;
  };
  for (const team of t.teams) row(team);
  for (const rec of records) {
    if (rec.cfg.tournamentId !== t.id) continue;
    const ms = replay(rec.cfg, rec.events);
    const res = computeResult(rec.cfg, ms);
    if (!res.done) continue;
    const a = row(rec.cfg.teamA);
    const b = row(rec.cfg.teamB);
    a.p += 1;
    b.p += 1;
    if (rec.cfg.noResult) {
      a.nr += 1;
      b.nr += 1;
      a.pts += t.ptsTie;
      b.pts += t.ptsTie;
      continue;
    }
    if (res.winner === 'A') {
      a.w += 1;
      b.l += 1;
      a.pts += t.ptsWin;
    } else if (res.winner === 'B') {
      b.w += 1;
      a.l += 1;
      b.pts += t.ptsWin;
    } else {
      a.t += 1;
      b.t += 1;
      a.pts += t.ptsTie;
      b.pts += t.ptsTie;
    }
    for (const st of ms.innings.filter((i) => !i.isSuper && i.started)) {
      const bat = st.battingSide === 'A' ? a : b;
      const bowl = st.battingSide === 'A' ? b : a;
      const o = oversFaced(st);
      bat.rf += st.runs;
      bat.of += o;
      bowl.ra += st.runs;
      bowl.oa += o;
    }
  }
  const list = [...rows.values()].map((r) => ({
    team: r.team,
    p: r.p,
    w: r.w,
    l: r.l,
    t: r.t,
    nr: r.nr,
    pts: r.pts,
    nrr: (r.of > 0 ? r.rf / r.of : 0) - (r.oa > 0 ? r.ra / r.oa : 0),
  }));
  return list.sort((x, y) => y.pts - x.pts || y.nrr - x.nrr || y.w - x.w);
}

export interface TournamentLeaders {
  runs: { name: string; value: number }[];
  wickets: { name: string; value: number }[];
}

export function tournamentLeaders(t: Tournament, records: MatchRecord[]): TournamentLeaders {
  const runs = new Map<string, number>();
  const wkts = new Map<string, number>();
  for (const rec of records) {
    if (rec.cfg.tournamentId !== t.id) continue;
    const ms = replay(rec.cfg, rec.events);
    for (const p of Object.values(matchPlayerStats(rec.cfg, ms))) {
      if (p.runs) runs.set(p.name, (runs.get(p.name) ?? 0) + p.runs);
      if (p.wickets) wkts.set(p.name, (wkts.get(p.name) ?? 0) + p.wickets);
    }
  }
  const toList = (m: Map<string, number>) =>
    [...m.entries()].map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value);
  return { runs: toList(runs), wickets: toList(wkts) };
}
