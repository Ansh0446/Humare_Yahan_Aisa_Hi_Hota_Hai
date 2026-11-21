import { oversLabel, type InningsState, type MatchState } from './innings';
import { sideName, type MatchConfig, type Side } from './types';

export interface MatchResult {
  done: boolean;
  winner: Side | 'tie' | null;
  text: string;
  /** A tie that can still be settled with a super over. */
  superOverAvailable: boolean;
  superOverPending: boolean;
  winType: 'runs' | 'wickets' | 'tie' | 'super' | 'none' | '';
  margin: number;
}

const base = (): MatchResult => ({
  done: false,
  winner: null,
  text: '',
  superOverAvailable: false,
  superOverPending: false,
  winType: '',
  margin: 0,
});

export function computeResult(cfg: MatchConfig, ms: MatchState): MatchResult {
  const r = base();
  if (cfg.noResult) return { ...r, done: true, text: 'No result', winType: 'none' };
  const i1 = ms.byInn[1];
  const i2 = ms.byInn[2];
  if (!i1 || !i1.started) return { ...r, text: 'Not started' };
  if (!i2 || !i2.started) return { ...r, text: i1.finished ? 'Innings break' : 'First innings' };
  if (!i2.finished) return { ...r, text: 'Second innings' };

  const target = i1.runs + 1;
  if (i2.runs >= target) {
    const left = i2.maxWickets - i2.wickets;
    return {
      ...r,
      done: true,
      winner: i2.battingSide,
      text: `${sideName(cfg, i2.battingSide)} won by ${left} wicket${left === 1 ? '' : 's'}`,
      winType: 'wickets',
      margin: left,
    };
  }
  if (i2.runs < i1.runs) {
    const m = i1.runs - i2.runs;
    return {
      ...r,
      done: true,
      winner: i1.battingSide,
      text: `${sideName(cfg, i1.battingSide)} won by ${m} run${m === 1 ? '' : 's'}`,
      winType: 'runs',
      margin: m,
    };
  }

  // tied
  let round = 0;
  for (;;) {
    const a = ms.byInn[3 + 2 * round];
    const b = ms.byInn[4 + 2 * round];
    if (!a) {
      return {
        ...r,
        done: round === 0,
        winner: 'tie',
        text: round === 0 ? 'Match tied' : 'Super over tied',
        superOverAvailable: true,
        winType: 'tie',
      };
    }
    if (!b || !b.finished || !a.finished) {
      return { ...r, winner: 'tie', text: 'Super over in progress', superOverPending: true, winType: 'tie' };
    }
    if (a.runs !== b.runs) {
      const w = b.runs > a.runs ? b.battingSide : a.battingSide;
      return {
        ...r,
        done: true,
        winner: w,
        text: `${sideName(cfg, w)} won the super over`,
        winType: 'super',
        margin: Math.abs(a.runs - b.runs),
      };
    }
    round += 1;
  }
}

export const scoreLine = (st: InningsState | undefined) => (st ? `${st.runs}/${st.wickets}` : '—');

/** Short status for cards and lists. */
export function liveSummary(cfg: MatchConfig, ms: MatchState): string {
  const res = computeResult(cfg, ms);
  if (res.done || res.superOverPending) return res.text;
  const cur = ms.current;
  if (!cur) return 'Not started';
  const ov = `${oversLabel(cur.balls)}/${cur.oversLimit} ov`;
  if (cur.target !== undefined && !cur.isSuper) {
    const need = cur.target - cur.runs;
    const left = cur.oversLimit * 6 - cur.balls;
    return `Chasing ${cur.target} · need ${Math.max(0, need)} off ${Math.max(0, left)}`;
  }
  return `${cur.inn === 1 ? '1st' : '2nd'} innings · ${ov}`;
}
