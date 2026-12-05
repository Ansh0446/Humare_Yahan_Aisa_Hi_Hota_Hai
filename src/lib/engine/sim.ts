import { availableBatters, bowlerStatus, replay } from './innings';
import type { BallEv, Ev, MatchConfig, Wicket, WicketType } from './types';

export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pickBall(rand: () => number, strength: number): Omit<BallEv, 't' | 'inn'> {
  const x = rand();
  const wk = 0.05 * strength;
  if (x < wk) return { kind: 'run', runs: 0, wicket: { type: 'Bowled', out: '' } };
  const y = rand();
  if (y < 0.3) return { kind: 'run', runs: 0 };
  if (y < 0.6) return { kind: 'run', runs: 1 };
  if (y < 0.7) return { kind: 'run', runs: 2 };
  if (y < 0.73) return { kind: 'run', runs: 3 };
  if (y < 0.85) return { kind: 'run', runs: 4 };
  if (y < 0.91) return { kind: 'run', runs: 6 };
  if (y < 0.95) return { kind: 'wd', runs: 0 };
  if (y < 0.97) return { kind: 'nb', runs: rand() < 0.5 ? 0 : 1 };
  if (y < 0.985) return { kind: 'bye', runs: 1 };
  return { kind: 'lb', runs: 1 };
}

const WICKETS: WicketType[] = ['Bowled', 'Caught', 'Caught', 'Caught behind', 'LBW', 'Run out', 'Stumped', 'Hit wicket'];

/** Plays one innings with random outcomes, appending to `events`. Used for demo data and tests. */
export function simulateInnings(cfg: MatchConfig, events: Ev[], inn: number, rand: () => number, strength = 1) {
  let ms = replay(cfg, events);
  const prior = ms.byInn[inn];
  if (!prior) {
    const bat = inn === 1 ? cfg.battingFirst : cfg.battingFirst === 'A' ? 'B' : 'A';
    const bowl = bat === 'A' ? 'B' : 'A';
    const sq = ms.squads[bat];
    events.push({ t: 'start', inn, striker: sq[0]!, nonStriker: sq[1] ?? null, bowler: ms.squads[bowl][0]! });
  }
  for (let guard = 0; guard < 2000; guard++) {
    ms = replay(cfg, events);
    const st = ms.byInn[inn]!;
    if (st.finished) return;
    if (st.needBatter) {
      const next = availableBatters(cfg, st, ms.squads)[0];
      if (!next) return;
      events.push({ t: 'newBatter', inn, name: next });
      continue;
    }
    if (st.needBowler) {
      const pool = ms.squads[st.bowlingSide];
      const next = pool.find((n) => bowlerStatus(cfg, st, n) === 'ok') ?? pool.find((n) => n !== st.lastOverBowler) ?? pool[0]!;
      events.push({ t: 'newBowler', inn, name: next });
      continue;
    }
    const b = pickBall(rand, strength);
    let wicket: Wicket | undefined;
    if (b.wicket) {
      const type = WICKETS[Math.floor(rand() * WICKETS.length)]!;
      const fielders = ms.squads[st.bowlingSide];
      const fielder = fielders[Math.floor(rand() * fielders.length)];
      wicket = { type, out: st.striker ?? '', fielder: type === 'Bowled' || type === 'LBW' || type === 'Hit wicket' ? undefined : fielder };
    }
    const ev: BallEv = { t: 'ball', inn, kind: b.kind, runs: b.runs, wicket };
    if ((b.kind === 'run' || b.kind === 'nb') && b.runs > 0) {
      ev.angle = Math.round(rand() * 360);
      ev.dist = 0.4 + rand() * 0.5;
    }
    events.push(ev);
  }
}

export function simulateMatch(cfg: MatchConfig, seed: number, strengths: [number, number] = [1, 1]): Ev[] {
  const rand = rng(seed);
  const events: Ev[] = [];
  simulateInnings(cfg, events, 1, rand, strengths[0]);
  simulateInnings(cfg, events, 2, rand, strengths[1]);
  return events;
}
