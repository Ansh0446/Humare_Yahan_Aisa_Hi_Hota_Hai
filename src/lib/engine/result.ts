import { oversLabel, type InningsState, type MatchState } from './innings';
import { isTest, sideName, type MatchConfig, type Side } from './types';

export interface MatchResult {
  done: boolean;
  winner: Side | 'tie' | null;
  text: string;
  /** A tie that can still be settled with a super over. */
  superOverAvailable: boolean;
  superOverPending: boolean;
  winType: 'runs' | 'wickets' | 'innings' | 'tie' | 'draw' | 'super' | 'none' | '';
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

const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** Total runs a side scored across all its innings of a Test. */
export const sideTotal = (ms: MatchState, side: Side) => ms.innings.filter((i) => i.battingSide === side).reduce((n, i) => n + i.runs, 0);

/** Balls left in a Test's shared overs pool (counting innings that are still going). */
export const poolLeft = (ms: MatchState) => Math.max(0, ms.pool - ms.innings.reduce((n, i) => n + i.balls, 0));

/**
 * Test result. One shared overs pool, up to 4 innings, no follow-on.
 * Chase done -> win by wickets. Chasing side all out -> higher total wins (equal = tie).
 * Pool used up without a finish -> draw.
 */
function computeTestResult(cfg: MatchConfig, ms: MatchState): MatchResult {
  const r = base();
  const [i1, i2, i3, i4] = [ms.byInn[1], ms.byInn[2], ms.byInn[3], ms.byInn[4]];
  if (!i1 || !i1.started) return { ...r, text: 'Not started' };
  const draw = (): MatchResult => ({ ...r, done: true, winner: 'tie', text: 'Match drawn', winType: 'draw' });
  const left = poolLeft(ms);
  if (!i1.finished) return { ...r, text: 'First innings' };
  if (i1.finishReason === 'overs' || left === 0) return draw();
  if (!i2 || !i2.started) return { ...r, text: 'Innings break' };
  if (!i2.finished) return { ...r, text: 'Second innings' };
  if (i2.finishReason === 'overs' || left === 0) return draw();
  if (!i3 || !i3.started) return { ...r, text: 'Third innings to start' };
  if (!i3.finished) return { ...r, text: 'Third innings' };
  const batFirst = i1.battingSide;
  const a = i1.runs + i3.runs;
  if (i2.runs > a) {
    // second side already ahead of both innings of the first side, nothing left to chase
    if (i3.finishReason === 'overs') return draw();
    const m = i2.runs - a;
    return { ...r, done: true, winner: i2.battingSide, text: `${sideName(cfg, i2.battingSide)} won by an innings and ${plural(m, 'run')}`, winType: 'innings', margin: m };
  }
  if (left === 0 || i3.finishReason === 'overs') return draw();
  if (!i4 || !i4.started) return { ...r, text: 'Fourth innings to start' };
  if (!i4.finished) return { ...r, text: 'Fourth innings' };
  const b = i2.runs + i4.runs;
  if (b > a) {
    const wl = i4.maxWickets - i4.wickets;
    return { ...r, done: true, winner: i4.battingSide, text: `${sideName(cfg, i4.battingSide)} won by ${plural(wl, 'wicket')}`, winType: 'wickets', margin: wl };
  }
  if (i4.finishReason === 'allout') {
    if (a > b) {
      const m = a - b;
      return { ...r, done: true, winner: batFirst, text: `${sideName(cfg, batFirst)} won by ${plural(m, 'run')}`, winType: 'runs', margin: m };
    }
    return { ...r, done: true, winner: 'tie', text: 'Match tied', winType: 'tie' };
  }
  return draw();
}

export function computeResult(cfg: MatchConfig, ms: MatchState): MatchResult {
  const r = base();
  if (cfg.noResult) return { ...r, done: true, text: 'No result', winType: 'none' };
  if (isTest(cfg)) return computeTestResult(cfg, ms);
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
  if (isTest(cfg)) {
    const left = poolLeft(ms);
    const lead = sideTotal(ms, 'A') - sideTotal(ms, 'B');
    const tail = `${oversLabel(left)} ov left`;
    if (cur.target !== undefined) return `Chasing ${cur.target} · need ${Math.max(0, cur.target - cur.runs)} · ${tail}`;
    if (cur.inn === 1) return `1st innings · ${tail}`;
    const side = lead >= 0 ? cfg.teamA : cfg.teamB;
    return `Inn ${cur.inn} · ${lead === 0 ? 'scores level' : `${side} lead by ${Math.abs(lead)}`} · ${tail}`;
  }
  const ov = `${oversLabel(cur.balls)}/${cur.oversLimit} ov`;
  if (cur.target !== undefined && !cur.isSuper) {
    const need = cur.target - cur.runs;
    const left = cur.oversLimit * 6 - cur.balls;
    return `Chasing ${cur.target} · need ${Math.max(0, need)} off ${Math.max(0, left)}`;
  }
  return `${cur.inn === 1 ? '1st' : '2nd'} innings · ${ov}`;
}
