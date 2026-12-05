import { create } from 'zustand';
import { useAppStore, exportData, type BackupData, type Preset, type SavedTeam } from './store';
import type { MatchRecord } from './engine/types';
import type { Tournament } from './engine/tournament';

/** What the cloud stores for one user. `version` is an opaque marker that changes on every write. */
export interface RemoteRow {
  data: BackupData;
  version: string;
}
export type PushResult = { ok: true; version: string } | { ok: false };
export interface CloudAdapter {
  pull(): Promise<RemoteRow | null>;
  /** `expected` = version we last saw (null = we believe no row exists). Must fail with ok:false if the row moved on. */
  push(data: BackupData, expected: string | null): Promise<PushResult>;
}

const uniq = <T,>(l: T[]) => [...new Set(l)];

/** Pure union-merge of two copies of the data. Local wins on conflicts, deletions (tombstones) win over copies. */
export function mergeData(local: BackupData, remote: BackupData): BackupData {
  const tombstones: Record<string, number> = { ...(remote.tombstones ?? {}) };
  for (const [k, v] of Object.entries(local.tombstones ?? {})) tombstones[k] = Math.max(v, tombstones[k] ?? 0);

  const byId = new Map<string, MatchRecord>();
  for (const m of [...remote.matches, ...local.matches]) {
    if (tombstones[m.cfg.id]) continue;
    const prev = byId.get(m.cfg.id);
    if (!prev || m.events.length >= prev.events.length) byId.set(m.cfg.id, m);
  }
  const matches = [...byId.values()].sort((a, b) => b.cfg.createdAt - a.cfg.createdAt);

  const tById = new Map<string, Tournament>();
  for (const t of [...remote.tournaments, ...local.tournaments]) if (!tombstones[`t:${t.id}`]) tById.set(t.id, t);
  const tournaments = [...tById.values()].sort((a, b) => b.createdAt - a.createdAt);

  const teamMap = new Map<string, SavedTeam>();
  for (const t of [...local.teams, ...remote.teams]) {
    const prev = teamMap.get(t.name);
    teamMap.set(t.name, { name: t.name, players: uniq([...(prev?.players ?? []), ...t.players]) });
  }
  const presetMap = new Map<string, Preset>();
  for (const p of [...remote.presets, ...local.presets]) presetMap.set(p.name, p);

  const ls = local.settings ?? {};
  const rs = remote.settings ?? {};
  const settings = { ...rs, ...ls };
  if (!ls.userName && rs.userName) settings.userName = rs.userName;
  if (!ls.userPhoto && rs.userPhoto) settings.userPhoto = rs.userPhoto;

  return {
    teams: [...teamMap.values()],
    players: uniq([...local.players, ...remote.players]),
    photos: { ...(remote.photos ?? {}), ...(local.photos ?? {}) },
    matches,
    tournaments,
    presets: [...presetMap.values()],
    settings,
    tombstones,
  };
}

export const hasLocalData = (d: BackupData) => d.matches.length > 0 || d.teams.length > 0 || d.players.length > 0 || d.tournaments.length > 0;

export type SyncMode = 'merge' | 'cloud' | 'local';
export interface SyncIO {
  adapter: CloudAdapter;
  getLocal: () => BackupData;
  apply: (d: BackupData) => void;
  version: () => string | null;
  setVersion: (v: string | null) => void;
}

/** One sync round. Returns 'needs-choice' (nothing changed) when both sides have data and this phone never synced. */
export async function syncOnce(io: SyncIO, mode: SyncMode | 'auto' = 'auto'): Promise<'ok' | 'needs-choice'> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const remote = await io.adapter.pull();
    const local = io.getLocal();
    const seen = io.version();
    let next = local;
    if (remote) {
      if (mode === 'auto' && seen === null && hasLocalData(local) && hasLocalData(remote.data)) return 'needs-choice';
      if (mode === 'cloud') {
        io.apply(remote.data);
        io.setVersion(remote.version);
        return 'ok';
      }
      if (mode !== 'local' && remote.version !== seen) {
        next = mergeData(local, remote.data);
        io.apply(next);
      }
    }
    const res = await io.adapter.push(next, remote ? remote.version : null);
    if (res.ok) {
      io.setVersion(res.version);
      return 'ok';
    }
    mode = 'merge'; // someone wrote in between: pull again and merge
  }
  throw new Error('Sync kept conflicting, try again');
}

export type SyncStatus = 'off' | 'idle' | 'syncing' | 'error' | 'offline';
interface SyncUi {
  status: SyncStatus;
  error: string;
  email: string;
  needsChoice: boolean;
  lastAt: number;
}
export const useSyncUi = create<SyncUi>(() => ({ status: 'off', error: '', email: '', needsChoice: false, lastAt: 0 }));

export const storeIO = (adapter: CloudAdapter): SyncIO => ({
  adapter,
  getLocal: exportData,
  apply: (d) => useAppStore.getState().replaceAll(d),
  version: () => useAppStore.getState().cloudVersion,
  setVersion: (v) => useAppStore.getState().setCloudVersion(v),
});
