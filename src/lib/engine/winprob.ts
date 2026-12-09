import { extrasTotal, type InningsState, type MatchState } from './innings';
import { isSolo, isTest, type MatchConfig, type Side } from './types';

export interface WinProb {
  /** whole percent; a + b + draw = 100 */
  a: number;
  b: number;
  draw: number;
}

const mulberry = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

/** Ball outcome odds: this match's own scoring so far, blended with an ordinary gully prior. */
function outcomeOdds(ms: MatchState, upTo: number) {
  const PRIOR_BALLS = 18;
  const prior = { dot: 0.36, one: 0.3, two: 0.08, three: 0.02, four: 0.11, six: 0.06, wkt: 0.07 };
  let balls = 0;
  let wkts = 0;
  let fours = 0;
  let sixes = 0;
  let rem = 0;
  for (const st of ms.innings) {
    if (st.inn > upTo || st.isSuper) continue;
    balls += st.balls;
    wkts += st.wickets;
    let bat = 0;
    for (const b of st.batters) {
      fours += b.fours;
      sixes += b.sixes;
      bat += b.runs;
    }
    rem += bat - 0 + extrasTotal(st);
  }
  rem = Math.max(0, rem - 4 * fours - 6 * sixes);
  // split the non-boundary runs into singles and doubles (3 : 1 by runs, a typical mix)
  const two = rem / 5;
  const one = (3 * rem) / 5;
  const n = balls + PRIOR_BALLS;
  const p = {
    wkt: (wkts + prior.wkt * PRIOR_BALLS) / n,
    six: (sixes + prior.six * PRIOR_BALLS) / n,
    four: (fours + prior.four * PRIOR_BALLS) / n,
    three: (prior.three * PRIOR_BALLS) / n,
    two: (two + prior.two * PRIOR_BALLS) / n,
    one: (one + prior.one * PRIOR_BALLS) / n,
  };
  const sum = p.wkt + p.six + p.four + p.three + p.two + p.one;
  return { ...p, dot: Math.max(0.02, 1 - sum) };
}

/**
 * Chance of each side winning, only while a target is being chased (limited overs, Test and super overs).
 * It plays out the rest of the innings 600 times with this match's own scoring pattern. The seed depends on the
 * score, so the same position always shows the same number. Returns null when there is nothing to chase.
 */
export function winProbability(cfg: MatchConfig, ms: MatchState): WinProb | null {
  const cur: InningsState | null = ms.current;
  if (!cur || isSolo(cfg) || cur.target === undefined || cur.finished || !cur.started) return null;
  const need = cur.target - cur.runs;
  const wl = cur.maxWickets - cur.wickets;
  const left = cur.maxBalls - cur.balls;
  const test = isTest(cfg);
  let win = 0;
  let lose = 0;
  let draw = 0;
  if (need <= 0) win = 1;
  else if (wl <= 0 || (left <= 0 && !test)) {
    // out of wickets or balls: only an exact tie in limited overs is shared
    if (!test && left <= 0 && wl > 0 && need === 1) win = 0.5, lose = 0.5;
    else lose = 1;
    if (test && wl > 0 && left <= 0) (lose = 0), (draw = 1);
  } else {
    const o = outcomeOdds(ms, cur.inn);
    const cut = [o.wkt, o.wkt + o.six, o.wkt + o.six + o.four, o.wkt + o.six + o.four + o.three, o.wkt + o.six + o.four + o.three + o.two, o.wkt + o.six + o.four + o.three + o.two + o.one];
    const rnd = mulberry((cur.inn * 7919 + cur.balls * 104729 + cur.runs * 1299709 + cur.wickets * 15485863 + cur.target * 32452843) | 0);
    const N = 600;
    for (let i = 0; i < N; i++) {
      let r = cur.runs;
      let w = 0;
      let b = 0;
      let done = false;
      while (b < left && !done) {
        b++;
        const u = rnd();
        if (u < cut[0]!) {
          if (++w >= wl) done = true;
        } else if (u < cut[1]!) r += 6;
        else if (u < cut[2]!) r += 4;
        else if (u < cut[3]!) r += 3;
        else if (u < cut[4]!) r += 2;
        else if (u < cut[5]!) r += 1;
        if (r >= cur.target) {
          win++;
          done = true;
          b = -1;
        }
      }
      if (b !== -1) {
        if (w >= wl) lose++;
        else if (test) draw++;
        else if (r === cur.target - 1) (win += 0.5), (lose += 0.5);
        else lose++;
      }
    }
    win /= N;
    lose /= N;
    draw /= N;
  }
  const bat = Math.round(win * 100);
  const dr = Math.round(draw * 100);
  const bowl = Math.max(0, 100 - bat - dr);
  const by: Record<Side, number> = { A: 0, B: 0 };
  by[cur.battingSide] = bat;
  by[cur.bowlingSide] = bowl;
  return { a: by.A, b: by.B, draw: dr };
}
