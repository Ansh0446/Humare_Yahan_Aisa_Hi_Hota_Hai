export type HcMode = 'normal' | 'multiply';
export const HC_MIN = 1;
export const HC_MAX = 10;

export interface HcBall {
  out: boolean;
  runs: number;
  /** same number in Multiply mode: runs are multiplied */
  multiplied: boolean;
}

/** bat = number the batter shows, bowl = number the bowler shows. */
export function resolveBall(mode: HcMode, bat: number, bowl: number): HcBall {
  if (bat === bowl) {
    // Normal: same hand = out. Multiply: same hand = the batter's number is multiplied by the bowler's.
    return mode === 'normal' ? { out: true, runs: 0, multiplied: false } : { out: false, runs: bat * bowl, multiplied: true };
  }
  if (mode === 'multiply' && Math.abs(bat - bowl) === 1) return { out: true, runs: 0, multiplied: false };
  return { out: false, runs: bat, multiplied: false };
}

export interface HcInnings {
  runs: number;
  wickets: number;
  balls: number;
  log: { bat: number; bowl: number; ball: HcBall }[];
}
export interface HcRules {
  mode: HcMode;
  wickets: number;
  overs: number;
}

export const newInnings = (): HcInnings => ({ runs: 0, wickets: 0, balls: 0, log: [] });

export function addBall(inn: HcInnings, bat: number, bowl: number, mode: HcMode): HcInnings {
  const ball = resolveBall(mode, bat, bowl);
  return { runs: inn.runs + ball.runs, wickets: inn.wickets + (ball.out ? 1 : 0), balls: inn.balls + 1, log: [...inn.log, { bat, bowl, ball }] };
}

export const inningsOver = (inn: HcInnings, r: HcRules, target?: number) =>
  inn.wickets >= r.wickets || inn.balls >= r.overs * 6 || (target !== undefined && inn.runs >= target);

export type HcResult = 'user' | 'comp' | 'tie';
export function hcResult(first: HcInnings, second: HcInnings, firstIsUser: boolean): HcResult {
  if (first.runs === second.runs) return 'tie';
  const firstWon = first.runs > second.runs;
  return firstWon === firstIsUser ? 'user' : 'comp';
}
