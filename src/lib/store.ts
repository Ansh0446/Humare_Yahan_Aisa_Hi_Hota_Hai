import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { undoLast } from './engine/innings';
import type { Tournament } from './engine/tournament';
import type { Ev, MatchConfig, MatchRecord, Rules } from './engine/types';

export interface SavedTeam {
  name: string;
  players: string[];
  /** `crest:<id>:<#hex>` or an uploaded image (data URL). Missing = initials. */
  logo?: string | undefined;
}
export interface Preset extends Rules {
  name: string;
}
export interface Settings {
  userName: string;
  userPhoto: string;
  potmMode: 'auto' | 'manual';
  wideRuns: number;
  noBallRuns: number;
  ptsWin: number;
  ptsTie: number;
  askShot: boolean;
  /** Six / wicket sound effects. Missing = on. */
  sound?: boolean;
  defaultRules: Rules;
}

export const DEFAULT_SETTINGS: Settings = {
  userName: '',
  userPhoto: '',
  potmMode: 'auto',
  wideRuns: 1,
  noBallRuns: 1,
  ptsWin: 2,
  ptsTie: 1,
  askShot: true,
  sound: true,
  defaultRules: { lastManStands: true, oneTipOneHand: false, bowlerLimit: 2 },
};

export interface BackupData {
  teams: SavedTeam[];
  players: string[];
  matches: MatchRecord[];
  tournaments: Tournament[];
  presets: Preset[];
  settings?: Partial<Settings> | undefined;
  photos?: Record<string, string> | undefined;
  /** Deleted item ids -> time. Matches use the plain id, tournaments use `t:<id>`. Lets deletions survive a cloud merge. */
  tombstones?: Record<string, number> | undefined;
}

type Theme = 'system' | 'light' | 'dark';

const DEFAULT_PRESETS: Preset[] = [
  { name: 'Classic gully', lastManStands: true, oneTipOneHand: false, bowlerLimit: 2 },
  { name: 'Anything goes', lastManStands: true, oneTipOneHand: true, bowlerLimit: 0 },
];

interface AppState {
  theme: Theme;
  setTheme: (t: Theme) => void;
  welcomed: boolean;
  welcome: () => void;
  settings: Settings;
  setSettings: (patch: Partial<Settings>) => void;
  lastSaved: number;
  tombstones: Record<string, number>;
  /** Opaque version of the cloud row this phone last synced with (null = never). */
  cloudVersion: string | null;
  setCloudVersion: (v: string | null) => void;

  teams: SavedTeam[];
  players: string[];
  photos: Record<string, string>;
  setPhoto: (name: string, url: string | null) => void;
  addTeam: (name: string, players?: string[], logo?: string) => void;
  setTeamLogo: (name: string, logo: string | null) => void;
  setTeamPlayers: (name: string, players: string[]) => void;
  removeTeam: (name: string) => void;
  addPlayer: (name: string) => void;
  renamePlayer: (oldName: string, newName: string) => void;
  removePlayer: (name: string) => void;

  matches: MatchRecord[];
  createMatch: (rec: MatchRecord) => void;
  dispatch: (id: string, ...evs: Ev[]) => void;
  undo: (id: string) => void;
  patchCfg: (id: string, patch: Partial<MatchConfig>) => void;
  setEvents: (id: string, events: Ev[], edited?: boolean) => void;
  annotateLastBall: (id: string, angle: number, dist: number) => void;
  completeMatch: (id: string) => void;
  deleteMatch: (id: string) => void;

  tournaments: Tournament[];
  addTournament: (t: Tournament) => void;
  removeTournament: (id: string) => void;

  presets: Preset[];
  addPreset: (p: Preset) => void;
  removePreset: (name: string) => void;

  replaceAll: (data: BackupData) => void;
  mergeIn: (data: BackupData) => void;
  clearAll: () => void;
}

const stamp = () => ({ lastSaved: Date.now() });
/** Drop tombstones for things that exist again (e.g. restored from a backup). */
const liveTombstones = (t: Record<string, number>, d: { matches: MatchRecord[]; tournaments: Tournament[] }) => {
  const alive = new Set([...d.matches.map((m) => m.cfg.id), ...d.tournaments.map((x) => `t:${x.id}`)]);
  return Object.fromEntries(Object.entries(t).filter(([k]) => !alive.has(k)));
};
const uniq = (list: string[]) => [...new Set(list)];
const mapMatch = (matches: MatchRecord[], id: string, fn: (r: MatchRecord) => MatchRecord) =>
  matches.map((m) => (m.cfg.id === id ? fn(m) : m));

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      theme: 'system',
      setTheme: (theme) => set({ theme }),
      welcomed: false,
      welcome: () => set({ welcomed: true }),
      settings: DEFAULT_SETTINGS,
      setSettings: (patch) => set((s) => ({ settings: { ...s.settings, ...patch }, ...stamp() })),
      lastSaved: 0,
      tombstones: {},
      cloudVersion: null,
      setCloudVersion: (cloudVersion) => set({ cloudVersion }),

      teams: [],
      players: [],
      photos: {},
      setPhoto: (name, url) =>
        set((s) => {
          const photos = { ...s.photos };
          if (url) photos[name] = url;
          else delete photos[name];
          return { photos, players: url ? uniq([...s.players, name]) : s.players, ...stamp() };
        }),
      setTeamLogo: (name, logo) =>
        set((s) => ({
          teams: s.teams.map((t) => (t.name === name ? { name: t.name, players: t.players, ...(logo ? { logo } : {}) } : t)),
          ...stamp(),
        })),
      addTeam: (name, players = [], logo) =>
        set((s) => {
          const n = name.trim();
          if (!n) return {};
          const exists = s.teams.some((t) => t.name === n);
          return {
            teams: exists ? (logo ? s.teams.map((t) => (t.name === n ? { ...t, logo } : t)) : s.teams) : [...s.teams, { name: n, players, ...(logo ? { logo } : {}) }],
            players: uniq([...s.players, ...players]),
            ...stamp(),
          };
        }),
      setTeamPlayers: (name, players) =>
        set((s) => ({
          teams: s.teams.map((t) => (t.name === name ? { ...t, players } : t)),
          players: uniq([...s.players, ...players]),
          ...stamp(),
        })),
      removeTeam: (name) => set((s) => ({ teams: s.teams.filter((t) => t.name !== name), ...stamp() })),
      addPlayer: (name) =>
        set((s) => {
          const n = name.trim();
          return n ? { players: uniq([...s.players, n]), ...stamp() } : {};
        }),
      renamePlayer: (oldName, newName) =>
        set((s) => {
          const n = newName.trim();
          if (!n || n === oldName) return {};
          const photos = { ...s.photos };
          if (photos[oldName]) {
            photos[n] = photos[oldName];
            delete photos[oldName];
          }
          return {
            photos,
            players: uniq(s.players.map((p) => (p === oldName ? n : p))),
            teams: s.teams.map((t) => ({ ...t, players: t.players.map((p) => (p === oldName ? n : p)) })),
            ...stamp(),
          };
        }),
      removePlayer: (name) =>
        set((s) => ({
          photos: Object.fromEntries(Object.entries(s.photos).filter(([k]) => k !== name)),
          players: s.players.filter((p) => p !== name),
          teams: s.teams.map((t) => ({ ...t, players: t.players.filter((p) => p !== name) })),
          ...stamp(),
        })),

      matches: [],
      createMatch: (rec) => set((s) => ({ matches: [rec, ...s.matches], ...stamp() })),
      dispatch: (id, ...evs) =>
        set((s) => ({ matches: mapMatch(s.matches, id, (r) => ({ ...r, events: [...r.events, ...evs] })), ...stamp() })),
      undo: (id) => set((s) => ({ matches: mapMatch(s.matches, id, (r) => ({ ...r, events: undoLast(r.events) })), ...stamp() })),
      patchCfg: (id, patch) =>
        set((s) => ({ matches: mapMatch(s.matches, id, (r) => ({ ...r, cfg: { ...r.cfg, ...patch } })), ...stamp() })),
      setEvents: (id, events, edited = false) =>
        set((s) => ({
          matches: mapMatch(s.matches, id, (r) => ({ cfg: edited ? { ...r.cfg, edited: true } : r.cfg, events })),
          ...stamp(),
        })),
      annotateLastBall: (id, angle, dist) =>
        set((s) => ({
          matches: mapMatch(s.matches, id, (r) => {
            const idx = r.events.map((e) => e.t).lastIndexOf('ball');
            const ev = r.events[idx];
            if (idx < 0 || !ev || ev.t !== 'ball') return r;
            const events = [...r.events];
            events[idx] = { ...ev, angle, dist };
            return { ...r, events };
          }),
          ...stamp(),
        })),
      completeMatch: (id) =>
        set((s) => ({
          matches: mapMatch(s.matches, id, (r) => ({ ...r, cfg: { ...r.cfg, status: 'completed', completedAt: Date.now() } })),
          ...stamp(),
        })),
      deleteMatch: (id) =>
        set((s) => ({ matches: s.matches.filter((m) => m.cfg.id !== id), tombstones: { ...s.tombstones, [id]: Date.now() }, ...stamp() })),

      tournaments: [],
      addTournament: (t) => set((s) => ({ tournaments: [t, ...s.tournaments], ...stamp() })),
      removeTournament: (id) =>
        set((s) => ({ tournaments: s.tournaments.filter((t) => t.id !== id), tombstones: { ...s.tombstones, [`t:${id}`]: Date.now() }, ...stamp() })),

      presets: DEFAULT_PRESETS,
      addPreset: (p) => set((s) => ({ presets: [...s.presets.filter((x) => x.name !== p.name), p], ...stamp() })),
      removePreset: (name) => set((s) => ({ presets: s.presets.filter((p) => p.name !== name), ...stamp() })),

      replaceAll: (data) =>
        set((s) => ({
          teams: data.teams,
          players: data.players,
          photos: data.photos ?? {},
          matches: data.matches,
          tournaments: data.tournaments,
          presets: data.presets,
          tombstones: liveTombstones({ ...s.tombstones, ...(data.tombstones ?? {}) }, data),
          settings: { ...s.settings, ...(data.settings ?? {}) },
          ...stamp(),
        })),
      mergeIn: (data) =>
        set((s) => {
          const ids = new Set(s.matches.map((m) => m.cfg.id));
          const tids = new Set(s.tournaments.map((t) => t.id));
          const teamNames = new Set(s.teams.map((t) => t.name));
          const presetNames = new Set(s.presets.map((p) => p.name));
          return {
            teams: [...s.teams, ...data.teams.filter((t) => !teamNames.has(t.name))],
            players: uniq([...s.players, ...data.players]),
            photos: { ...(data.photos ?? {}), ...s.photos },
            matches: [...s.matches, ...data.matches.filter((m) => !ids.has(m.cfg.id))].sort((a, b) => b.cfg.createdAt - a.cfg.createdAt),
            tournaments: [...s.tournaments, ...data.tournaments.filter((t) => !tids.has(t.id))],
            presets: [...s.presets, ...data.presets.filter((p) => !presetNames.has(p.name))],
            tombstones: liveTombstones(s.tombstones, { matches: [...s.matches, ...data.matches], tournaments: [...s.tournaments, ...data.tournaments] }),
            ...stamp(),
          };
        }),
      clearAll: () =>
        set((s) => {
          const now = Date.now();
          const tombstones = { ...s.tombstones };
          s.matches.forEach((m) => (tombstones[m.cfg.id] = now));
          s.tournaments.forEach((t) => (tombstones[`t:${t.id}`] = now));
          return { teams: [], players: [], photos: {}, matches: [], tournaments: [], presets: DEFAULT_PRESETS, tombstones, ...stamp() };
        }),
    }),
    {
      name: 'gullyscore-v2',
      version: 2,
      skipHydration: true,
      storage: createJSONStorage(() => localStorage),
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<AppState>;
        return { ...current, ...p, settings: { ...DEFAULT_SETTINGS, ...(p.settings ?? {}) } };
      },
      partialize: (s) => ({
        theme: s.theme,
        welcomed: s.welcomed,
        settings: s.settings,
        lastSaved: s.lastSaved,
        tombstones: s.tombstones,
        cloudVersion: s.cloudVersion,
        teams: s.teams,
        players: s.players,
        photos: s.photos,
        matches: s.matches,
        tournaments: s.tournaments,
        presets: s.presets,
      }),
    },
  ),
);

export const exportData = (): BackupData => {
  const s = useAppStore.getState();
  return { teams: s.teams, players: s.players, photos: s.photos, matches: s.matches, tournaments: s.tournaments, presets: s.presets, settings: s.settings, tombstones: s.tombstones };
};
