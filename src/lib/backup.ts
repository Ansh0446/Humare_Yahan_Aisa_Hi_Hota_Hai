import { z } from 'zod';
import type { BackupData } from './store';

export const BACKUP_VERSION = 1;

const side = z.enum(['A', 'B']);
const wicket = z.object({
  type: z.enum(['Bowled', 'Caught', 'Caught (1T1H)', 'Caught behind', 'Run out', 'Stumped', 'LBW', 'Hit wicket']),
  out: z.string(),
  fielder: z.string().optional(),
});
const ev = z.discriminatedUnion('t', [
  z.object({ t: z.literal('start'), inn: z.number(), striker: z.string(), nonStriker: z.string().nullable(), bowler: z.string() }),
  z.object({
    t: z.literal('ball'),
    inn: z.number(),
    kind: z.enum(['run', 'wd', 'nb', 'bye', 'lb', 'pen']),
    runs: z.number(),
    wicket: wicket.optional(),
    angle: z.number().optional(),
    dist: z.number().optional(),
  }),
  z.object({ t: z.literal('newBatter'), inn: z.number(), name: z.string() }),
  z.object({ t: z.literal('newBowler'), inn: z.number(), name: z.string() }),
  z.object({ t: z.literal('swap'), inn: z.number() }),
  z.object({ t: z.literal('retire'), inn: z.number(), batter: z.string(), kind: z.enum(['hurt', 'out']) }),
  z.object({ t: z.literal('setOvers'), inn: z.number(), overs: z.number() }),
  z.object({ t: z.literal('squad'), inn: z.number(), side, name: z.string(), op: z.enum(['add', 'remove']) }),
  z.object({ t: z.literal('end'), inn: z.number() }),
  z.object({ t: z.literal('declare'), inn: z.number() }),
]);
const cfg = z
  .object({
    id: z.string(),
    createdAt: z.number(),
    teamA: z.string(),
    teamB: z.string(),
    squads: z.object({ A: z.array(z.string()), B: z.array(z.string()) }),
    captains: z.object({ A: z.string().optional(), B: z.string().optional() }),
    keepers: z.object({ A: z.string().optional(), B: z.string().optional() }),
    overs: z.number(),
    format: z.enum(['limited', 'test', 'solo']).optional(),
    rules: z.object({ lastManStands: z.boolean(), oneTipOneHand: z.boolean(), bowlerLimit: z.number() }),
    wideRuns: z.number(),
    noBallRuns: z.number(),
    tossWinner: side,
    tossChoice: z.enum(['bat', 'bowl']),
    battingFirst: side,
    potmMode: z.enum(['auto', 'manual']),
    status: z.enum(['live', 'completed']),
    superOvers: z.array(
      z.object({ first: side, trio: z.object({ A: z.array(z.string()), B: z.array(z.string()) }), bowler: z.object({ A: z.string(), B: z.string() }) }),
    ),
  })
  .passthrough();
const fixture = z.object({ id: z.string(), round: z.number(), label: z.string(), a: z.string().nullable(), b: z.string().nullable() }).passthrough();
const tournament = z.object({
  id: z.string(),
  name: z.string(),
  format: z.enum(['league', 'knockout']),
  teams: z.array(z.string()),
  overs: z.number(),
  ptsWin: z.number(),
  ptsTie: z.number(),
  fixtures: z.array(fixture),
  createdAt: z.number(),
});
const schema = z.object({
  app: z.literal('gullyscore'),
  version: z.number(),
  exportedAt: z.number(),
  data: z.object({
    teams: z.array(z.object({ name: z.string(), players: z.array(z.string()), logo: z.string().optional() })),
    players: z.array(z.string()),
    matches: z.array(z.object({ cfg, events: z.array(ev) })),
    tournaments: z.array(tournament),
    presets: z.array(z.object({ name: z.string(), lastManStands: z.boolean(), oneTipOneHand: z.boolean(), bowlerLimit: z.number() })),
    settings: z.record(z.unknown()).optional(),
    photos: z.record(z.string()).optional(),
    tombstones: z.record(z.number()).optional(),
  }),
});

export function buildBackup(data: BackupData): string {
  return JSON.stringify({ app: 'gullyscore', version: BACKUP_VERSION, exportedAt: Date.now(), data }, null, 2);
}

export type ParsedBackup = { ok: true; data: BackupData; exportedAt: number } | { ok: false; error: string };

export function parseBackup(text: string): ParsedBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'That file is not valid JSON.' };
  }
  if (typeof raw !== 'object' || !raw || (raw as { app?: unknown }).app !== 'gullyscore') {
    return { ok: false, error: 'This is not a GullyScore backup file.' };
  }
  const res = schema.safeParse(raw);
  if (!res.success) {
    const first = res.error.issues[0];
    return { ok: false, error: `Backup is damaged or from a newer version (${first?.path.join('.') ?? 'unknown'}: ${first?.message ?? 'invalid'}).` };
  }
  if (res.data.version > BACKUP_VERSION) {
    return { ok: false, error: 'This backup was made by a newer version of GullyScore.' };
  }
  return { ok: true, data: res.data.data as unknown as BackupData, exportedAt: res.data.exportedAt };
}

export interface ImportPreview {
  matchesNew: number;
  matchesDup: number;
  teamsNew: number;
  playersNew: number;
  tournamentsNew: number;
  presetsNew: number;
}

export function previewImport(data: BackupData, cur: BackupData): ImportPreview {
  const ids = new Set(cur.matches.map((m) => m.cfg.id));
  const tids = new Set(cur.tournaments.map((t) => t.id));
  const teams = new Set(cur.teams.map((t) => t.name));
  const players = new Set(cur.players);
  const presets = new Set(cur.presets.map((p) => p.name));
  return {
    matchesNew: data.matches.filter((m) => !ids.has(m.cfg.id)).length,
    matchesDup: data.matches.filter((m) => ids.has(m.cfg.id)).length,
    teamsNew: data.teams.filter((t) => !teams.has(t.name)).length,
    playersNew: data.players.filter((p) => !players.has(p)).length,
    tournamentsNew: data.tournaments.filter((t) => !tids.has(t.id)).length,
    presetsNew: data.presets.filter((p) => !presets.has(p.name)).length,
  };
}

export function downloadFile(name: string, content: string | Blob, type = 'application/json') {
  const blob = content instanceof Blob ? content : new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
