import { isSolo, isTest, other, type BallEv, type BallKind, type Ev, type MatchConfig, type Side, type WicketType } from './types';

export const oversLabel = (balls: number) => `${Math.floor(balls / 6)}.${balls % 6}`;

export interface BatStat {
  name: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  out: boolean;
  retired: '' | 'hurt' | 'out';
  how: string;
}
export interface BowlStat {
  name: string;
  balls: number;
  runs: number;
  wickets: number;
  maidens: number;
  wides: number;
  noballs: number;
  dots: number;
}
export interface FieldStat {
  catches: number;
  runouts: number;
  stumpings: number;
}
export interface BallItem {
  n: number;
  label: string;
  total: number;
  legal: boolean;
  wicket: boolean;
  kind: BallKind;
  over: number;
  batter: string;
  bowler: string;
}
export interface Fow {
  score: number;
  wicket: number;
  player: string;
  over: string;
}
export interface Partnership {
  a: string;
  b: string;
  runs: number;
  balls: number;
}
export interface WagonShot {
  batter: string;
  runs: number;
  angle: number;
  dist: number;
}

export interface InningsState {
  inn: number;
  isSuper: boolean;
  battingSide: Side;
  bowlingSide: Side;
  squadSize: number;
  maxWickets: number;
  oversLimit: number;
  /** Balls this innings may still use at most (Test: what is left of the shared pool when it began). */
  maxBalls: number;
  target: number | undefined;
  runs: number;
  wickets: number;
  balls: number;
  extras: { wd: number; nb: number; b: number; lb: number; pen: number };
  striker: string | null;
  nonStriker: string | null;
  bowler: string | null;
  lastOverBowler: string | null;
  lone: boolean;
  freeHit: boolean;
  batters: BatStat[];
  bowlers: BowlStat[];
  fielding: Record<string, FieldStat>;
  fow: Fow[];
  partnerships: Partnership[];
  part: Partnership | null;
  timeline: BallItem[];
  currentOver: BallItem[];
  lastOver: BallItem[];
  wagon: WagonShot[];
  runsByOver: number[];
  curOverLegal: number;
  curOverCharged: number;
  overMixed: boolean;
  needBatter: boolean;
  needBowler: boolean;
  started: boolean;
  finished: boolean;
  finishReason: string;
}

export interface MatchState {
  innings: InningsState[];
  byInn: Record<number, InningsState | undefined>;
  current: InningsState | null;
  squads: Record<Side, string[]>;
  /** Test only: total balls in the shared pool. */
  pool: number;
}

export const extrasTotal = (st: InningsState) =>
  st.extras.wd + st.extras.nb + st.extras.b + st.extras.lb + st.extras.pen;

export const allPartnerships = (st: InningsState): Partnership[] =>
  st.part && (st.part.runs > 0 || st.part.balls > 0) ? [...st.partnerships, st.part] : st.partnerships;

export const getBat = (st: InningsState, name: string) => st.batters.find((b) => b.name === name);
export const getBowl = (st: InningsState, name: string) => st.bowlers.find((b) => b.name === name);

function inningsSide(cfg: MatchConfig, inn: number): Side {
  if (isSolo(cfg)) return 'A'; // one batter per innings, always from the "A" list
  if (isTest(cfg)) return inn % 2 === 1 ? cfg.battingFirst : other(cfg.battingFirst);
  if (inn <= 2) return inn === 1 ? cfg.battingFirst : other(cfg.battingFirst);
  const r = Math.floor((inn - 3) / 2);
  const first = cfg.superOvers[r]?.first ?? other(cfg.battingFirst);
  return (inn - 3) % 2 === 0 ? first : other(first);
}

export function soTrio(cfg: MatchConfig, inn: number): string[] {
  const side = inningsSide(cfg, inn);
  const r = Math.floor((inn - 3) / 2);
  return cfg.superOvers[r]?.trio[side] ?? cfg.squads[side].slice(0, 3);
}

function maxWicketsFor(cfg: MatchConfig, st: InningsState) {
  if (st.isSuper) return Math.min(2, Math.max(1, st.squadSize - 1));
  const n = st.squadSize;
  return Math.max(1, cfg.rules.lastManStands ? n : n - 1);
}

/** Runs the side batting in `inn` must score to win in a Test's last innings (never below 1). */
export function testTarget(byInn: Record<number, InningsState | undefined>, inn: number): number | undefined {
  if (inn !== 4) return undefined;
  const [a1, b1, a2] = [byInn[1], byInn[2], byInn[3]];
  if (!a1 || !b1 || !a2) return undefined;
  return Math.max(1, a1.runs + a2.runs - b1.runs + 1);
}

function createInnings(cfg: MatchConfig, inn: number, squads: Record<Side, string[]>, byInn: Record<number, InningsState | undefined>, pool: number): InningsState {
  const test = isTest(cfg);
  const prev = byInn[inn - 1];
  const battingSide = inningsSide(cfg, inn);
  const solo = isSolo(cfg);
  const isSuper = !test && !solo && inn > 2;
  const used = test ? Object.values(byInn).reduce((n, x) => n + (x && x.inn < inn ? x.balls : 0), 0) : 0;
  const maxBalls = test ? Math.max(0, pool - used) : (isSuper ? 1 : cfg.overs) * 6;
  const squadSize = solo ? 1 : isSuper ? soTrio(cfg, inn).length : squads[battingSide].length;
  const st: InningsState = {
    inn,
    isSuper,
    battingSide,
    bowlingSide: other(battingSide),
    squadSize,
    maxWickets: 1,
    oversLimit: Math.ceil(maxBalls / 6),
    maxBalls,
    target: solo ? undefined : test ? testTarget(byInn, inn) : inn % 2 === 0 && prev ? prev.runs + 1 : undefined,
    runs: 0,
    wickets: 0,
    balls: 0,
    extras: { wd: 0, nb: 0, b: 0, lb: 0, pen: 0 },
    striker: null,
    nonStriker: null,
    bowler: null,
    lastOverBowler: null,
    lone: false,
    freeHit: false,
    batters: [],
    bowlers: [],
    fielding: {},
    fow: [],
    partnerships: [],
    part: null,
    timeline: [],
    currentOver: [],
    lastOver: [],
    wagon: [],
    runsByOver: [],
    curOverLegal: 0,
    curOverCharged: 0,
    overMixed: false,
    needBatter: false,
    needBowler: false,
    started: false,
    finished: false,
    finishReason: '',
  };
  st.maxWickets = maxWicketsFor(cfg, st);
  return st;
}

function ensureBat(st: InningsState, name: string): BatStat {
  let b = getBat(st, name);
  if (!b) {
    b = { name, runs: 0, balls: 0, fours: 0, sixes: 0, out: false, retired: '', how: '' };
    st.batters.push(b);
  }
  return b;
}
function ensureBowl(st: InningsState, name: string): BowlStat {
  let b = getBowl(st, name);
  if (!b) {
    b = { name, balls: 0, runs: 0, wickets: 0, maidens: 0, wides: 0, noballs: 0, dots: 0 };
    st.bowlers.push(b);
  }
  return b;
}
function fieldOf(st: InningsState, name: string): FieldStat {
  let f = st.fielding[name];
  if (!f) {
    f = { catches: 0, runouts: 0, stumpings: 0 };
    st.fielding[name] = f;
  }
  return f;
}

export function availableBatters(cfg: MatchConfig, st: InningsState, squads: Record<Side, string[]>): string[] {
  const pool = st.isSuper ? soTrio(cfg, st.inn) : squads[st.battingSide];
  return pool.filter((n) => {
    const b = getBat(st, n);
    return !b || b.retired === 'hurt';
  });
}

export type BowlerStatus = 'ok' | 'limit' | 'consecutive';
export function bowlerStatus(cfg: MatchConfig, st: InningsState, name: string, squads?: Record<Side, string[]>): BowlerStatus {
  const limit = st.isSuper ? 0 : cfg.rules.bowlerLimit;
  const balls = getBowl(st, name)?.balls ?? 0;
  if (limit > 0 && balls >= limit * 6) return 'limit';
  if (st.lastOverBowler === name && st.curOverLegal === 0 && st.balls > 0 && st.balls % 6 === 0) {
    // tiny sides (e.g. 1 v 1): if nobody else can bowl, the same bowler may carry on
    const pool = st.isSuper ? [] : (squads ?? cfg.squads)[st.bowlingSide];
    const someoneElse = pool.some((n) => n !== name && n !== st.striker && n !== st.nonStriker && !(limit > 0 && (getBowl(st, n)?.balls ?? 0) >= limit * 6));
    if (st.isSuper || someoneElse) return 'consecutive';
  }
  return 'ok';
}

function dismissalText(type: WicketType, bowler: string, fielder: string | undefined): string {
  switch (type) {
    case 'Bowled':
      return `b ${bowler}`;
    case 'Caught':
      return fielder && fielder === bowler ? `c & b ${bowler}` : `c ${fielder ?? '?'} b ${bowler}`;
    case 'Caught (1T1H)':
      return `c ${fielder ?? '?'} b ${bowler} (1T1H)`;
    case 'Caught behind':
      return `c †${fielder ?? '?'} b ${bowler}`;
    case 'Stumped':
      return `st †${fielder ?? '?'} b ${bowler}`;
    case 'LBW':
      return `lbw b ${bowler}`;
    case 'Hit wicket':
      return `hit wicket b ${bowler}`;
    case 'Run out':
      return fielder ? `run out (${fielder})` : 'run out';
  }
}

export function wicketAllowed(kind: BallKind, type: WicketType, freeHit: boolean): boolean {
  if (freeHit && type !== 'Run out') return false;
  switch (kind) {
    case 'run':
      return true;
    case 'wd':
      return type === 'Stumped' || type === 'Run out' || type === 'Hit wicket';
    case 'nb':
    case 'bye':
    case 'lb':
      return type === 'Run out';
    case 'pen':
      return false;
  }
}

function swapEnds(st: InningsState) {
  const s = st.striker;
  st.striker = st.nonStriker;
  st.nonStriker = s;
}

function finish(st: InningsState, reason: string) {
  if (st.finished) return;
  st.finished = true;
  st.finishReason = reason;
  st.needBatter = false;
  st.needBowler = false;
  if (st.part) {
    st.partnerships.push(st.part);
    st.part = null;
  }
}

function checkFinish(st: InningsState) {
  if (st.finished || !st.started) return;
  if (st.target !== undefined && st.runs >= st.target) finish(st, 'chased');
  else if (st.wickets >= st.maxWickets) finish(st, 'allout');
  else if (st.balls >= st.maxBalls) finish(st, 'overs');
}

function labelFor(e: BallEv, wicket: boolean): string {
  let base: string;
  switch (e.kind) {
    case 'run':
      base = String(e.runs);
      break;
    case 'wd':
      base = e.runs ? `Wd+${e.runs}` : 'Wd';
      break;
    case 'nb':
      base = e.runs ? `Nb+${e.runs}` : 'Nb';
      break;
    case 'bye':
      base = `${e.runs}B`;
      break;
    case 'lb':
      base = `${e.runs}LB`;
      break;
    case 'pen':
      base = `Pen${e.runs}`;
      break;
  }
  if (wicket) return base === '0' ? 'W' : `${base}W`;
  return base;
}

function applyNewBatter(cfg: MatchConfig, st: InningsState, name: string, squads: Record<Side, string[]>) {
  if (!st.needBatter || st.finished) return;
  if (!availableBatters(cfg, st, squads).includes(name)) return;
  const existing = getBat(st, name);
  if (existing) existing.retired = '';
  else ensureBat(st, name);
  const other_ = st.striker === null ? st.nonStriker : st.striker;
  if (st.striker === null) st.striker = name;
  else st.nonStriker = name;
  st.needBatter = false;
  st.part = other_ ? { a: other_, b: name, runs: 0, balls: 0 } : null;
}

function autoBatter(cfg: MatchConfig, st: InningsState, squads: Record<Side, string[]>) {
  const avail = availableBatters(cfg, st, squads);
  // a bicchu who is bowling right now cannot walk in to bat
  const next = avail.find((n) => n !== st.bowler) ?? avail[0];
  if (next) applyNewBatter(cfg, st, next, squads);
  else finish(st, 'allout');
}

function bowlingPool(cfg: MatchConfig, st: InningsState, squads: Record<Side, string[]>): string[] {
  if (st.isSuper) {
    const r = Math.floor((st.inn - 3) / 2);
    const b = cfg.superOvers[r]?.bowler[st.bowlingSide];
    return b ? [b] : squads[st.bowlingSide].slice(0, 1);
  }
  return squads[st.bowlingSide];
}

function autoBowler(cfg: MatchConfig, st: InningsState, squads: Record<Side, string[]>) {
  // a bicchu who is batting right now cannot bowl
  const all = bowlingPool(cfg, st, squads);
  const free = all.filter((n) => n !== st.striker && n !== st.nonStriker);
  const pool = free.length ? free : all;
  const pick = pool.find((n) => bowlerStatus(cfg, st, n, squads) === 'ok') ?? pool.find((n) => n !== st.lastOverBowler) ?? pool[0];
  if (pick) {
    st.bowler = pick;
    ensureBowl(st, pick);
  }
  st.needBowler = false;
}

function endOver(st: InningsState) {
  const bowler = st.bowler;
  if (bowler && st.curOverLegal === 6 && st.curOverCharged === 0 && !st.overMixed) {
    ensureBowl(st, bowler).maidens += 1;
  }
  if (!st.lone) swapEnds(st);
  st.lastOverBowler = bowler;
  st.needBowler = true;
  st.runsByOver.push(st.runs);
  st.lastOver = st.currentOver;
  st.currentOver = [];
  st.curOverLegal = 0;
  st.curOverCharged = 0;
  st.overMixed = false;
}

function engageLone(cfg: MatchConfig, st: InningsState) {
  if (cfg.rules.lastManStands && !st.isSuper && st.wickets === st.squadSize - 1 && st.wickets < st.maxWickets) {
    const survivor = st.striker ?? st.nonStriker;
    st.striker = survivor;
    st.nonStriker = null;
    st.lone = true;
    st.needBatter = false;
    if (st.part) {
      st.partnerships.push(st.part);
      st.part = null;
    }
    return true;
  }
  return false;
}

function applyBall(cfg: MatchConfig, st: InningsState, e: BallEv, squads: Record<Side, string[]>) {
  if (st.finished || !st.started) return;
  if (st.needBatter) autoBatter(cfg, st, squads);
  if (st.finished) return;
  if (st.needBowler || !st.bowler) autoBowler(cfg, st, squads);
  if (!st.striker || !st.bowler) return;

  const striker = st.striker;
  const bowler = st.bowler;
  const kind = e.kind;
  const legal = kind === 'run' || kind === 'bye' || kind === 'lb';
  let bat = 0;
  let extra = 0;
  switch (kind) {
    case 'run':
      bat = e.runs;
      break;
    case 'nb':
      bat = e.runs;
      extra = cfg.noBallRuns;
      break;
    case 'wd':
      extra = cfg.wideRuns + e.runs;
      break;
    case 'bye':
    case 'lb':
    case 'pen':
      extra = e.runs;
      break;
  }
  const total = bat + extra;
  const bs = ensureBowl(st, bowler);
  const bt = ensureBat(st, striker);
  const overIndex = Math.floor(st.balls / 6);
  const wasFreeHit = st.freeHit;

  st.runs += total;
  if (kind === 'wd') st.extras.wd += extra;
  else if (kind === 'nb') st.extras.nb += extra;
  else if (kind === 'bye') st.extras.b += extra;
  else if (kind === 'lb') st.extras.lb += extra;
  else if (kind === 'pen') st.extras.pen += extra;

  if (kind !== 'wd' && kind !== 'pen') bt.balls += 1;
  if (kind === 'run' || kind === 'nb') {
    bt.runs += bat;
    if (bat === 4) bt.fours += 1;
    if (bat === 6) bt.sixes += 1;
  }
  if (kind === 'run' || kind === 'nb' || kind === 'wd') {
    bs.runs += total;
    st.curOverCharged += total;
  }
  if (kind === 'wd') bs.wides += 1;
  if (kind === 'nb') bs.noballs += 1;
  if (legal) {
    bs.balls += 1;
    st.balls += 1;
    st.curOverLegal += 1;
    if ((kind === 'run' && bat === 0) || kind === 'bye' || kind === 'lb') bs.dots += 1;
  }
  if (kind === 'nb') st.freeHit = true;
  else if (legal) st.freeHit = false;

  if (st.part) {
    st.part.runs += total;
    if (legal) st.part.balls += 1;
  }

  if (e.angle !== undefined && (kind === 'run' || kind === 'nb') && bat > 0) {
    st.wagon.push({ batter: striker, runs: bat, angle: e.angle, dist: e.dist ?? 0.75 });
  }

  // strike rotation on odd completed runs
  if (!st.lone && kind !== 'pen' && st.nonStriker && e.runs % 2 === 1) swapEnds(st);

  // wicket
  let wicketFell = false;
  const w = e.wicket && wicketAllowed(kind, e.wicket.type, wasFreeHit) ? e.wicket : undefined;
  if (w) {
    const outName = w.out === st.striker || w.out === st.nonStriker ? w.out : st.striker ?? striker;
    const ob = ensureBat(st, outName);
    ob.out = true;
    ob.how = dismissalText(w.type, bowler, w.fielder);
    if (st.striker === outName) st.striker = null;
    else if (st.nonStriker === outName) st.nonStriker = null;
    st.wickets += 1;
    if (w.type !== 'Run out') bs.wickets += 1;
    if (w.fielder) {
      const f = fieldOf(st, w.fielder);
      if (w.type === 'Caught' || w.type === 'Caught (1T1H)' || w.type === 'Caught behind') f.catches += 1;
      else if (w.type === 'Run out') f.runouts += 1;
      else if (w.type === 'Stumped') f.stumpings += 1;
    }
    st.fow.push({ score: st.runs, wicket: st.wickets, player: outName, over: oversLabel(st.balls) });
    if (st.part) {
      st.partnerships.push(st.part);
      st.part = null;
    }
    wicketFell = true;
  }

  const item: BallItem = {
    n: st.timeline.length + 1,
    label: labelFor(e, !!w),
    total,
    legal,
    wicket: !!w,
    kind,
    over: overIndex,
    batter: striker,
    bowler,
  };
  st.timeline.push(item);
  st.currentOver.push(item);

  if (wicketFell) {
    if (st.wickets < st.maxWickets) {
      if (!engageLone(cfg, st)) st.needBatter = true;
    }
  }
  if (legal && st.balls % 6 === 0) endOver(st);
  checkFinish(st);
  if (st.finished) st.needBowler = false;
}

export function replay(cfg: MatchConfig, events: Ev[]): MatchState {
  const squads: Record<Side, string[]> = { A: [...cfg.squads.A], B: [...cfg.squads.B] };
  const byInn: Record<number, InningsState | undefined> = {};
  let current: InningsState | null = null;
  let pool = cfg.overs * 6;

  for (const e of events) {
    if (e.t === 'start') {
      const st = createInnings(cfg, e.inn, squads, byInn, pool);
      byInn[e.inn] = st;
      current = st;
      st.striker = e.striker;
      st.nonStriker = e.nonStriker;
      st.bowler = e.bowler;
      ensureBat(st, e.striker);
      if (e.nonStriker) ensureBat(st, e.nonStriker);
      ensureBowl(st, e.bowler);
      st.part = e.nonStriker ? { a: e.striker, b: e.nonStriker, runs: 0, balls: 0 } : null;
      st.started = true;
      if (!e.nonStriker) st.lone = true;
      checkFinish(st);
      continue;
    }
    const st = byInn[e.inn];
    if (!st) continue;
    switch (e.t) {
      case 'ball':
        applyBall(cfg, st, e, squads);
        break;
      case 'newBatter':
        applyNewBatter(cfg, st, e.name, squads);
        break;
      case 'newBowler': {
        if (st.finished) break;
        if (st.bowler && st.bowler !== e.name && st.balls % 6 !== 0) st.overMixed = true;
        st.bowler = e.name;
        ensureBowl(st, e.name);
        st.needBowler = false;
        break;
      }
      case 'swap':
        if (!st.lone && st.striker && st.nonStriker) swapEnds(st);
        break;
      case 'retire': {
        if (st.finished || (st.lone && e.kind === 'hurt')) break;
        const at = st.striker === e.batter ? 'striker' : st.nonStriker === e.batter ? 'nonStriker' : null;
        if (!at) break;
        const b = ensureBat(st, e.batter);
        if (e.kind === 'hurt') {
          b.retired = 'hurt';
          b.how = 'retired hurt';
        } else {
          b.out = true;
          b.retired = 'out';
          b.how = 'retired out';
          st.wickets += 1;
          st.fow.push({ score: st.runs, wicket: st.wickets, player: e.batter, over: oversLabel(st.balls) });
        }
        st[at] = null;
        if (st.part) {
          st.partnerships.push(st.part);
          st.part = null;
        }
        if (e.kind === 'out' && st.wickets >= st.maxWickets) break;
        if (!(e.kind === 'out' && engageLone(cfg, st))) st.needBatter = true;
        break;
      }
      case 'setOvers':
        if (isTest(cfg)) {
          // Test: the number is the whole match's overs, this innings gets what the earlier ones left over
          pool = Math.max(6, e.overs * 6);
          const used = Object.values(byInn).reduce((n, x) => n + (x && x.inn < st.inn ? x.balls : 0), 0);
          st.maxBalls = Math.max(st.balls, pool - used);
          st.oversLimit = Math.ceil(st.maxBalls / 6);
        } else {
          st.oversLimit = Math.max(1, e.overs);
          st.maxBalls = st.oversLimit * 6;
        }
        if (st.finished && st.finishReason === 'overs' && st.balls < st.maxBalls) {
          st.finished = false;
          st.finishReason = '';
        }
        break;
      case 'squad': {
        const list = squads[e.side];
        if (e.op === 'add' && !list.includes(e.name)) list.push(e.name);
        if (e.op === 'remove') {
          const i = list.indexOf(e.name);
          if (i >= 0) list.splice(i, 1);
        }
        for (const inn of Object.values(byInn)) {
          if (inn && !inn.isSuper && inn.battingSide === e.side) {
            inn.squadSize = list.length;
            inn.maxWickets = maxWicketsFor(cfg, inn);
          }
        }
        break;
      }
      case 'end':
        finish(st, 'ended');
        break;
      case 'declare':
        if (st.started) finish(st, 'declared');
        break;
    }
    checkFinish(st);
  }
  const innings = Object.values(byInn)
    .filter((x): x is InningsState => !!x)
    .sort((a, b) => a.inn - b.inn);
  return { innings, byInn, current, squads, pool };
}

/** Remove the last ball and everything after it (new batter / new bowler picks). */
export function undoLast(events: Ev[]): Ev[] {
  const out = [...events];
  const lastE = out.at(-1);
  // taking back a declaration / early end only reopens that innings
  if (lastE?.t === 'declare' || lastE?.t === 'end') return out.slice(0, -1);
  while (out.length) {
    const e = out.pop();
    if (e?.t === 'ball') return out;
    if (e?.t === 'start') {
      out.push(e);
      return out;
    }
  }
  return out;
}

export const crr = (runs: number, balls: number) => (balls > 0 ? (runs / balls) * 6 : 0);

export interface InningsPlan {
  inn: number;
  isSuper: boolean;
  battingSide: Side;
  bowlingSide: Side;
  batPool: string[];
  bowlPool: string[];
}

/** Who may bat and bowl in a given innings number (also for an innings that has not started yet). */
export function planInnings(cfg: MatchConfig, squads: Record<Side, string[]>, inn: number): InningsPlan {
  const battingSide = inningsSide(cfg, inn);
  const bowlingSide = other(battingSide);
  if (isSolo(cfg)) {
    const batter = squads.A[inn - 1];
    return { inn, isSuper: false, battingSide, bowlingSide, batPool: batter ? [batter] : [], bowlPool: squads.B.filter((n) => n !== batter) };
  }
  const isSuper = !isTest(cfg) && inn > 2;
  const r = Math.floor((inn - 3) / 2);
  return {
    inn,
    isSuper,
    battingSide,
    bowlingSide,
    batPool: isSuper ? soTrio(cfg, inn) : squads[battingSide],
    bowlPool: isSuper ? [cfg.superOvers[r]?.bowler[bowlingSide] ?? squads[bowlingSide][0] ?? ''].filter(Boolean) : squads[bowlingSide],
  };
}
