import { replay } from './engine/innings';
import { simulateMatch } from './engine/sim';
import { leagueFixtures, type Tournament } from './engine/tournament';
import type { Ev, MatchConfig, MatchRecord } from './engine/types';
import type { BackupData } from './store';

const TEAMS: { name: string; players: string[] }[] = [
  { name: 'Gully Warriors', players: ['Arjun Sharma', 'Rohan Patel', 'Kabir Singh', 'Dev Mehta', 'Aditya Rao', 'Vikram Nair'] },
  { name: 'Street Strikers', players: ['Ishaan Gupta', 'Sameer Khan', 'Nikhil Joshi', 'Rahul Verma', 'Yash Kapoor', 'Manav Shah'] },
  { name: 'Pitch Pirates', players: ['Karan Malhotra', 'Tanmay Desai', 'Harsh Iyer', 'Pranav Reddy', 'Siddharth Bose', 'Varun Menon'] },
  { name: 'Boundary Boys', players: ['Aman Tiwari', 'Zaid Ansari', 'Ritvik Saxena', 'Omkar Patil', 'Jay Thakkar', 'Neel Chopra'] },
];

const DAY = 86_400_000;

function cfgFor(i: number, a: number, b: number, now: number, extra: Partial<MatchConfig> = {}): MatchConfig {
  const A = TEAMS[a]!;
  const B = TEAMS[b]!;
  return {
    id: `demo-${i}-${now.toString(36)}`,
    createdAt: now - (12 - i) * DAY + i * 3_600_000,
    teamA: A.name,
    teamB: B.name,
    squads: { A: [...A.players], B: [...B.players] },
    captains: { A: A.players[0]!, B: B.players[0]! },
    keepers: { A: A.players[3]!, B: B.players[3]! },
    overs: 5,
    rules: { lastManStands: i % 2 === 0, oneTipOneHand: i % 3 === 0, bowlerLimit: 2 },
    wideRuns: 1,
    noBallRuns: 1,
    tossWinner: i % 2 === 0 ? 'A' : 'B',
    tossChoice: 'bat',
    battingFirst: i % 2 === 0 ? 'A' : 'B',
    potmMode: 'auto',
    status: 'completed',
    superOvers: [],
    ...extra,
  };
}

export function buildDemo(): BackupData {
  const now = Date.now();
  const matches: MatchRecord[] = [];
  const pairs: [number, number][] = [[0, 1], [2, 3], [0, 2], [1, 3], [0, 3], [1, 2]];
  const tId = `demo-t-${now.toString(36)}`;
  const fixtures = leagueFixtures(TEAMS.map((t) => t.name));
  pairs.forEach(([a, b], i) => {
    const cfg = cfgFor(i, a, b, now);
    const fx = fixtures.find((f) => (f.a === TEAMS[a]!.name && f.b === TEAMS[b]!.name) || (f.a === TEAMS[b]!.name && f.b === TEAMS[a]!.name));
    if (fx && i < 5) {
      cfg.tournamentId = tId;
      cfg.fixtureId = fx.id;
    }
    matches.push({ cfg, events: simulateMatch(cfg, 1000 + i * 31, [1, 1]) });
  });

  // one unfinished match: first innings done, chase under way
  const liveCfg = cfgFor(7, 1, 0, now, { status: 'live', createdAt: now - 20 * 60_000, overs: 6 });
  const full: Ev[] = simulateMatch(liveCfg, 4242);
  const secondStart = full.findIndex((e) => e.t === 'start' && e.inn === 2);
  const liveEvents = full.slice(0, secondStart + 11);
  if (replay(liveCfg, liveEvents).byInn[2]?.finished) liveEvents.length = secondStart + 6;
  matches.unshift({ cfg: liveCfg, events: liveEvents });

  const tournament: Tournament = {
    id: tId,
    name: 'Sunday Gully League',
    format: 'league',
    teams: TEAMS.map((t) => t.name),
    overs: 5,
    ptsWin: 2,
    ptsTie: 1,
    fixtures,
    createdAt: now - 14 * DAY,
  };

  return {
    teams: TEAMS,
    players: TEAMS.flatMap((t) => t.players),
    matches,
    tournaments: [tournament],
    presets: [
      { name: 'Classic gully', lastManStands: true, oneTipOneHand: false, bowlerLimit: 2 },
      { name: 'Anything goes', lastManStands: true, oneTipOneHand: true, bowlerLimit: 0 },
    ],
  };
}
