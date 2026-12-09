import { HC_MAX, HC_MIN, resolveBall, type HcMode } from './hand-cricket';

export type HcLevel = 'easy' | 'medium' | 'hard';

export interface PickCtx {
  level: HcLevel;
  mode: HcMode;
  /** what the computer is doing this ball */
  role: 'bat' | 'bowl';
  /** numbers the user showed earlier in the opposite role (user batting numbers when the computer bowls, and vice versa), oldest first */
  history: number[];
  /** wickets the computer's side has left (when it bats) and runs it still needs, if chasing */
  wicketsLeft?: number;
  need?: number | undefined;
  ballsLeft?: number;
}

const NUMS = Array.from({ length: HC_MAX - HC_MIN + 1 }, (_, i) => HC_MIN + i);
const uniform = (rng: () => number) => NUMS[Math.floor(rng() * NUMS.length)]!;

function topTwo(h: number[]): number[] {
  const c = new Map<number, number>();
  for (const n of h) c.set(n, (c.get(n) ?? 0) + 1);
  return [...c.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([n]) => n);
}

/** Estimated chance the user shows each number next, from recent habits and what they tend to show after their last number. */
export function userDistribution(history: number[]): Record<number, number> {
  const p: Record<number, number> = {};
  for (const n of NUMS) p[n] = 0.5;
  const last = history[history.length - 1];
  history.forEach((n, i) => {
    p[n]! += Math.pow(0.9, history.length - 1 - i);
    if (last !== undefined && i > 0 && history[i - 1] === last) p[n]! += 1.5;
  });
  const total = NUMS.reduce((s, n) => s + p[n]!, 0);
  for (const n of NUMS) p[n]! /= total;
  return p;
}

function hardPick(ctx: PickCtx, rng: () => number): number {
  const p = userDistribution(ctx.history);
  let best = -Infinity;
  let bestNums: number[] = [];
  for (const c of NUMS) {
    let out = 0;
    let runs = 0;
    for (const b of NUMS) {
      const r = ctx.role === 'bat' ? resolveBall(ctx.mode, c, b) : resolveBall(ctx.mode, b, c);
      out += p[b]! * (r.out ? 1 : 0);
      runs += p[b]! * r.runs;
    }
    let score: number;
    if (ctx.role === 'bowl') score = out * 6 - runs;
    else {
      const rate = ctx.need !== undefined && ctx.ballsLeft ? ctx.need / ctx.ballsLeft : 0;
      const pen = (ctx.wicketsLeft ?? 2) <= 1 ? 9 : rate > 7 ? 2 : 5;
      score = runs - out * pen;
    }
    if (score > best + 1e-9) {
      best = score;
      bestNums = [c];
    } else if (Math.abs(score - best) <= 1e-9) bestNums.push(c);
  }
  return bestNums[Math.floor(rng() * bestNums.length)]!;
}

export function compPick(ctx: PickCtx, rng: () => number = Math.random): number {
  if (ctx.level === 'easy' || ctx.history.length < 2) return uniform(rng);
  if (ctx.level === 'medium') {
    if (rng() < 0.5) return uniform(rng);
    const hot = topTwo(ctx.history.slice(-10));
    if (ctx.role === 'bowl') return hot[Math.floor(rng() * hot.length)]!;
    const rest = NUMS.filter((n) => !hot.includes(n));
    return rest[Math.floor(rng() * rest.length)]!;
  }
  // hard: still 20% random so it can be beaten
  return rng() < 0.2 ? uniform(rng) : hardPick(ctx, rng);
}
