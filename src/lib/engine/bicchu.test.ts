import { describe, expect, it } from 'vitest';
import { bowlerStatus, replay } from './innings';
import { matchPlayerStats } from './stats';
import { sideOf, type BallEv, type Ev, type MatchConfig } from './types';
import { cleanName, isNameTaken, playerNameError, searchPlayers } from '../players';
import { buildBackup, parseBackup } from '../backup';

const names = (p: string, n: number) => Array.from({ length: n }, (_, i) => `${p}${i + 1}`);
const cfg = (): MatchConfig => ({
  id: 'b1', createdAt: 1, teamA: 'A', teamB: 'B',
  squads: { A: [...names('A', 3), 'Bic'], B: [...names('B', 3), 'Bic'] },
  bicchu: 'Bic', captains: {}, keepers: {}, overs: 2,
  rules: { lastManStands: false, oneTipOneHand: false, bowlerLimit: 0 },
  wideRuns: 1, noBallRuns: 1, tossWinner: 'A', tossChoice: 'bat', battingFirst: 'A',
  potmMode: 'auto', status: 'live', superOvers: [],
});
const R = (inn: number, runs: number): BallEv => ({ t: 'ball', inn, kind: 'run', runs });

describe('bicchu', () => {
  it('bats for both sides and counts as a batter in every innings, with wickets = squad - 1', () => {
    const c = cfg();
    const ev: Ev[] = [{ t: 'start', inn: 1, striker: 'A1', nonStriker: 'Bic', bowler: 'B1' }, R(1, 4), R(1, 1)];
    let ms = replay(c, ev);
    expect(ms.current!.squadSize).toBe(4);
    expect(ms.current!.maxWickets).toBe(3);
    ev.push({ t: 'end', inn: 1 }, { t: 'start', inn: 2, striker: 'B1', nonStriker: 'Bic', bowler: 'A1' }, R(2, 6));
    ms = replay(c, ev);
    const s = matchPlayerStats(c, ms)['Bic']!;
    expect(s.runs).toBe(0 + 0); // Bic faced nothing yet
    expect(ms.innings.map((i) => i.batters.some((b) => b.name === 'Bic'))).toEqual([true, true]);
  });
  it('bicchu who is batting is not auto-picked as the next bowler', () => {
    const c = cfg();
    c.squads.B = ['Bic', 'B1', 'B2', 'B3'];
    const ev: Ev[] = [{ t: 'start', inn: 1, striker: 'A1', nonStriker: 'Bic', bowler: 'B1' }];
    for (let i = 0; i < 7; i++) ev.push(R(1, 0));
    const ms = replay(c, ev);
    expect(ms.current!.bowler).toBe('B2');
  });
  it('has no single side, so he gets no team win/loss', () => {
    expect(sideOf(cfg(), 'Bic')).toBeNull();
    expect(sideOf(cfg(), 'A1')).toBe('A');
  });
  it('survives a backup round-trip', () => {
    const rec = { cfg: cfg(), events: [] as Ev[] };
    const out = buildBackup({ teams: [], players: [], photos: {}, matches: [rec], tournaments: [], presets: [], settings: undefined as never, tombstones: {} } as never);
    const back = parseBackup(out);
    expect(back.ok && back.data.matches[0]!.cfg.bicchu).toBe('Bic');
  });
});

describe('player names', () => {
  const list = ['Rahul', 'Aman Singh'];
  it('is case and space insensitive', () => {
    expect(cleanName('  Aman   Singh ')).toBe('Aman Singh');
    expect(isNameTaken('rahul', list)).toBe(true);
    expect(isNameTaken('Rahul K', list)).toBe(false);
  });
  it('gives a red message with a suggestion when taken', () => {
    expect(playerNameError('RAHUL', list)).toMatch(/not available.*full name.*RAHUL_123/);
    expect(playerNameError('Rahul_123', list)).toBeNull();
    expect(playerNameError('  ', list)).toBeNull();
  });
  it('searches and sorts', () => {
    expect(searchPlayers(['Zed', 'Amit', 'amar'], 'am')).toEqual(['amar', 'Amit']);
  });
});

describe('1 v 1 with a bicchu', () => {
  it('the only bowler may bowl back-to-back overs', () => {
    const c = cfg();
    c.squads = { A: ['A1', 'Bic'], B: ['B1', 'Bic'] };
    const ev: Ev[] = [{ t: 'start', inn: 1, striker: 'A1', nonStriker: 'Bic', bowler: 'B1' }];
    for (let i = 0; i < 6; i++) ev.push(R(1, 1));
    const ms = replay(c, ev);
    expect(bowlerStatus(c, ms.current!, 'B1', ms.squads)).toBe('ok');
    ev.push(R(1, 0));
    expect(replay(c, ev).current!.bowler).toBe('B1');
  });
});

describe('bicchu career', () => {
  const rec = (ev: Ev[]) => ({ cfg: cfg(), events: ev });
  it('batting and bowling for the SAME team is 1 match', async () => {
    const { buildCareer } = await import('./stats');
    const ev: Ev[] = [{ t: 'start', inn: 1, striker: 'A1', nonStriker: 'Bic', bowler: 'B1' }, R(1, 1), R(1, 1), { t: 'end', inn: 1 }, { t: 'start', inn: 2, striker: 'B1', nonStriker: 'B2', bowler: 'Bic' }, R(2, 1)];
    const c = buildCareer([rec(ev)])['Bic']!;
    expect(c.matches).toBe(1);
    expect(c.batInns).toBe(1);
    expect(c.bBalls).toBe(1);
  });
  it('playing for BOTH teams is 2 matches', async () => {
    const { buildCareer } = await import('./stats');
    const ev: Ev[] = [{ t: 'start', inn: 1, striker: 'A1', nonStriker: 'Bic', bowler: 'B1' }, R(1, 2), { t: 'end', inn: 1 }, { t: 'start', inn: 2, striker: 'B1', nonStriker: 'Bic', bowler: 'A1' }, R(2, 4)];
    const c = buildCareer([rec(ev)])['Bic']!;
    expect(c.matches).toBe(2);
    expect(c.batInns).toBe(2);
  });
  it('a bicchu who did nothing is not counted', async () => {
    const { buildCareer } = await import('./stats');
    const ev: Ev[] = [{ t: 'start', inn: 1, striker: 'A1', nonStriker: 'A2', bowler: 'B1' }, R(1, 1)];
    expect(buildCareer([rec(ev)])['Bic']).toBeUndefined();
  });
});
