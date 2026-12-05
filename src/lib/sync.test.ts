import { describe, expect, it } from 'vitest';
import { mergeData, syncOnce, type CloudAdapter, type RemoteRow, type SyncIO } from './sync';
import type { BackupData } from './store';
import type { MatchRecord } from './engine/types';

const match = (id: string, events = 0, createdAt = 1): MatchRecord =>
  ({ cfg: { id, createdAt }, events: Array.from({ length: events }, () => ({ t: 'swap', inn: 1 })) }) as unknown as MatchRecord;
const empty = (): BackupData => ({ teams: [], players: [], matches: [], tournaments: [], presets: [], photos: {}, settings: {}, tombstones: {} });
const data = (p: Partial<BackupData>): BackupData => ({ ...empty(), ...p });

describe('mergeData', () => {
  it('unions matches by id and keeps the copy with more events', () => {
    const m = mergeData(data({ matches: [match('a', 3), match('b', 1, 5)] }), data({ matches: [match('a', 7), match('c', 1, 9)] }));
    expect(m.matches.map((x) => x.cfg.id)).toEqual(['c', 'b', 'a']);
    expect(m.matches.find((x) => x.cfg.id === 'a')!.events).toHaveLength(7);
  });
  it('tombstones beat copies on either side', () => {
    const m = mergeData(data({ matches: [match('a')], tombstones: { b: 5 } }), data({ matches: [match('b')], tombstones: { a: 6 } }));
    expect(m.matches).toHaveLength(0);
    expect(m.tombstones).toEqual({ a: 6, b: 5 });
  });
  it('unions teams, players, photos (local wins) and fills empty profile', () => {
    const m = mergeData(
      data({ teams: [{ name: 'T', players: ['x'] }], players: ['x'], photos: { x: 'L' }, settings: { userName: '' } }),
      data({ teams: [{ name: 'T', players: ['y'] }, { name: 'U', players: [] }], players: ['y'], photos: { x: 'R', y: 'R' }, settings: { userName: 'Raj', userPhoto: 'p' } }),
    );
    expect(m.teams).toEqual([{ name: 'T', players: ['x', 'y'] }, { name: 'U', players: [] }]);
    expect(m.players).toEqual(['x', 'y']);
    expect(m.photos).toEqual({ x: 'L', y: 'R' });
    expect(m.settings).toMatchObject({ userName: 'Raj', userPhoto: 'p' });
  });
});

function fake(initial: RemoteRow | null) {
  let row = initial;
  let n = initial ? Number(initial.version) : 0;
  let interfere: (() => void) | null = null;
  const adapter: CloudAdapter = {
    pull: async () => (row ? { ...row } : null),
    push: async (d, expected) => {
      const f = interfere;
      interfere = null;
      f?.();
      if ((row?.version ?? null) !== expected) return { ok: false };
      row = { data: d, version: String(++n) };
      return { ok: true, version: row.version };
    },
  };
  const state = { local: empty(), version: null as string | null };
  const io: SyncIO = { adapter, getLocal: () => state.local, apply: (d) => (state.local = d), version: () => state.version, setVersion: (v) => (state.version = v) };
  return { io, state, get row() { return row; }, setInterfere: (f: () => void) => (interfere = f) };
}

describe('syncOnce', () => {
  it('first sync with empty cloud just uploads', async () => {
    const f = fake(null);
    f.state.local = data({ matches: [match('a')] });
    expect(await syncOnce(f.io)).toBe('ok');
    expect(f.row!.data.matches).toHaveLength(1);
    expect(f.state.version).toBe('1');
  });
  it('first sync with data on both sides asks, then merge works', async () => {
    const f = fake({ data: data({ matches: [match('r')] }), version: '1' });
    f.state.local = data({ matches: [match('l')] });
    expect(await syncOnce(f.io)).toBe('needs-choice');
    expect(f.state.local.matches).toHaveLength(1);
    expect(await syncOnce(f.io, 'merge')).toBe('ok');
    expect(f.state.local.matches.map((m) => m.cfg.id).sort()).toEqual(['l', 'r']);
    expect(f.row!.data.matches).toHaveLength(2);
  });
  it('cloud mode replaces this phone; local mode overwrites the cloud', async () => {
    const a = fake({ data: data({ matches: [match('r')] }), version: '1' });
    a.state.local = data({ matches: [match('l')] });
    await syncOnce(a.io, 'cloud');
    expect(a.state.local.matches.map((m) => m.cfg.id)).toEqual(['r']);
    const b = fake({ data: data({ matches: [match('r')] }), version: '1' });
    b.state.local = data({ matches: [match('l')] });
    await syncOnce(b.io, 'local');
    expect(b.row!.data.matches.map((m) => m.cfg.id)).toEqual(['l']);
  });
  it('another device writing between pull and push is merged, not lost', async () => {
    const f = fake({ data: data({ matches: [match('r')] }), version: '1' });
    f.state.version = '1';
    f.state.local = data({ matches: [match('r'), match('l')] });
    f.setInterfere(() => f.io.adapter.push(data({ matches: [match('r'), match('z')] }), '1'));
    expect(await syncOnce(f.io)).toBe('ok');
    expect(f.row!.data.matches.map((m) => m.cfg.id).sort()).toEqual(['l', 'r', 'z']);
  });
  it('a deletion on this phone reaches the cloud', async () => {
    const f = fake({ data: data({ matches: [match('a'), match('b')] }), version: '1' });
    f.state.version = '1';
    f.state.local = data({ matches: [match('b')], tombstones: { a: 9 } });
    await syncOnce(f.io);
    expect(f.row!.data.matches.map((m) => m.cfg.id)).toEqual(['b']);
  });
});
