import { format } from 'date-fns';
import { useMemo } from 'react';
import { oversLabel, replay, type InningsState, type MatchState } from './engine/innings';
import { computeResult, liveSummary, type MatchResult } from './engine/result';
import { isTest, type MatchRecord, type Side } from './engine/types';
import { useAppStore } from './store';

const cache = new WeakMap<MatchRecord, MatchState>();

/** Replays a record once and remembers the answer until the record object changes. */
export function replayRec(rec: MatchRecord): MatchState {
  let ms = cache.get(rec);
  if (!ms) {
    ms = replay(rec.cfg, rec.events);
    cache.set(rec, ms);
  }
  return ms;
}

export function useRecord(id: string | undefined): MatchRecord | undefined {
  return useAppStore((s) => s.matches.find((m) => m.cfg.id === id));
}

export interface SideScore {
  inn: InningsState | undefined;
  text: string;
  overs: string;
}

export interface MatchView {
  rec: MatchRecord;
  ms: MatchState;
  result: MatchResult;
  summary: string;
  score: Record<Side, SideScore>;
  live: boolean;
}

export function matchView(rec: MatchRecord): MatchView {
  const ms = replayRec(rec);
  const result = computeResult(rec.cfg, ms);
  const mk = (side: Side): SideScore => {
    const all = ms.innings.filter((i) => !i.isSuper && i.battingSide === side && i.started);
    const inn = isTest(rec.cfg) ? all.at(-1) : all[0];
    if (isTest(rec.cfg) && inn) {
      const text = all.map((i) => `${i.runs}/${i.wickets}${i.finishReason === 'declared' ? 'd' : ''}`).join(' & ');
      return { inn, text, overs: oversLabel(all.reduce((n, i) => n + i.balls, 0)) };
    }
    return inn
      ? { inn, text: `${inn.runs}/${inn.wickets}`, overs: oversLabel(inn.balls) }
      : { inn: undefined, text: rec.cfg.status === 'live' ? 'Yet to bat' : '—', overs: '' };
  };
  return { rec, ms, result, summary: liveSummary(rec.cfg, ms), score: { A: mk('A'), B: mk('B') }, live: rec.cfg.status === 'live' };
}

export function useMatchView(rec: MatchRecord | undefined): MatchView | undefined {
  return useMemo(() => (rec ? matchView(rec) : undefined), [rec]);
}

export const fmtDate = (ts: number) => format(ts, 'd MMM yyyy');
export const fmtDateTime = (ts: number) => format(ts, 'd MMM, h:mm a');
export const num = (n: number, d = 2) => (Number.isFinite(n) ? n.toFixed(d) : '0.00');
export const sr = (runs: number, balls: number) => (balls > 0 ? ((runs / balls) * 100).toFixed(1) : '0.0');
export const econ = (runs: number, balls: number) => (balls > 0 ? (runs / (balls / 6)).toFixed(2) : '0.00');
