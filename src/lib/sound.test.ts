import { describe, expect, it } from 'vitest';
import { soundForBall } from './sound';
import type { BallEv } from './engine/types';

const b = (o: Partial<BallEv>): BallEv => ({ t: 'ball', inn: 1, kind: 'run', runs: 0, ...o });
describe('soundForBall', () => {
  it('six, bowled, run out and other wickets each get their clip', () => {
    expect(soundForBall(b({ runs: 6 }))).toBe('six');
    expect(soundForBall(b({ kind: 'nb', runs: 6 }))).toBe('six');
    expect(soundForBall(b({ wicket: { type: 'Bowled', out: '' } }))).toBe('bowled');
    expect(soundForBall(b({ wicket: { type: 'Run out', out: '' } }))).toBe('runout');
    expect(soundForBall(b({ wicket: { type: 'Caught', out: '' } }))).toBe('wicket');
  });
  it('plain runs, fours and wides are silent; a wicket beats a six', () => {
    expect(soundForBall(b({ runs: 4 }))).toBeNull();
    expect(soundForBall(b({ kind: 'wd', runs: 0 }))).toBeNull();
    expect(soundForBall(b({ kind: 'nb', runs: 6, wicket: { type: 'Run out', out: '' } }))).toBe('runout');
  });
});

describe('playSound sequencing', () => {
  it('never overlaps: win waits for the ball sound, ball sounds replace each other', async () => {
    const started: { name: string; stopped: boolean; end: () => void }[] = [];
    let nextName = '';
    class FakeSrc {
      buffer: unknown;
      onended: (() => void) | null = null;
      rec = { name: '', stopped: false, end: () => this.onended?.() };
      connect() {}
      start() { this.rec.name = (this.buffer as { n: string }).n; started.push(this.rec); }
      stop() { this.rec.stopped = true; }
    }
    class FakeCtx {
      state = 'running';
      destination = {};
      resume() { return Promise.resolve(); }
      createBufferSource() { return new FakeSrc(); }
      decodeAudioData() { return Promise.resolve({ n: nextName }); }
    }
    (globalThis as unknown as { window: unknown }).window = { AudioContext: FakeCtx };
    globalThis.fetch = (async (url: string) => {
      nextName = String(url).split('/').pop()!.replace('.mp3', '');
      return { ok: true, arrayBuffer: async () => new ArrayBuffer(1) };
    }) as never;
    const m = await import('./sound');
    m.preloadSounds();
    await new Promise((r) => setTimeout(r, 20));
    // decode mock gives the last requested name, so re-map buffers by name through a second pass
    // (each load resolves with the name set at fetch time)
    m.playSound('six');
    expect(started.length).toBeGreaterThan(0);
    const before = started.length;
    m.playSound('win'); // six still playing -> must wait
    expect(started.length).toBe(before);
    started[started.length - 1]!.end(); // six finishes -> win starts
    expect(started.length).toBe(before + 1);
    m.playSound('wicket'); // a new ball sound replaces whatever plays
    expect(started[started.length - 2]!.stopped).toBe(true);
  });
});

describe('winDecided', () => {
  const P = ['P1', 'P2'];
  const cfg = (): import('./engine/types').MatchConfig => ({
    id: 'w', createdAt: 1, teamA: 'Solo', teamB: '2', format: 'solo', squads: { A: [...P], B: [...P] }, captains: {}, keepers: {}, overs: 1,
    rules: { lastManStands: false, oneTipOneHand: false, bowlerLimit: 0 }, wideRuns: 1, noBallRuns: 1, tossWinner: 'A', tossChoice: 'bat', battingFirst: 'A', potmMode: 'auto', status: 'live', superOvers: [],
  });
  const out = (inn: number) => ({ t: 'ball' as const, inn, kind: 'run' as const, runs: 0, wicket: { type: 'Bowled' as const, out: '' } });
  it('is false mid-match and true on the ball that ends it', async () => {
    const { winDecided } = await import('./sound');
    const a = { t: 'start' as const, inn: 1, striker: 'P1', nonStriker: null, bowler: 'P2' };
    const b = { t: 'start' as const, inn: 2, striker: 'P2', nonStriker: null, bowler: 'P1' };
    const six = { t: 'ball' as const, inn: 1, kind: 'run' as const, runs: 6 };
    expect(winDecided(cfg(), [a, six, out(1)])).toBe(false);
    expect(winDecided(cfg(), [a, six, out(1), b, out(2)])).toBe(true);
  });
});
