import { createFileRoute, Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { useAppStore } from '@/lib/store';
import { econ, num } from '@/lib/hooks';
import { BarRow, Empty, SearchField, Segment } from '@/components/gully/shared';
import { Label, PickList } from '@/components/gully/pickers';
import { buildCareer, playerHeadToHead, teamHeadToHead, teamRecords, type Career } from '@/lib/engine/stats';
import { oversLabel } from '@/lib/engine/innings';
import { PlayerAvatar } from '@/components/gully/avatar';

export const Route = createFileRoute('/stats/')({ component: Stats });

const TABS = ['Batting', 'Bowling', 'Leaders', 'Head-to-head'];

function PlayerLink({ name }: { name: string }) {
  return (
    <Link to="/stats/player/$name" params={{ name }} className="font-bold text-[11px] inline-flex items-center gap-2">
      <PlayerAvatar name={name} size={22} />
      {name}
    </Link>
  );
}

function Stats() {
  const matches = useAppStore((s) => s.matches);
  const [tab, setTab] = useState('Batting');
  const [q, setQ] = useState('');
  const career = useMemo(() => Object.values(buildCareer(matches.filter((m) => m.cfg.status === 'completed'))), [matches]);
  const list = career.filter((c) => c.name.toLowerCase().includes(q.toLowerCase()));

  if (!career.length) {
    return (
      <>
        <div className="page-heading">
          <h1>Stats</h1>
        </div>
        <Empty title="No stats yet" text="Finish a match and career stats appear here." />
      </>
    );
  }

  return (
    <>
      <div className="page-heading">
        <h1>Stats</h1>
      </div>
      <Segment items={TABS} value={tab} onChange={setTab} />

      {tab === 'Batting' && (
        <>
          <SearchField value={q} onChange={setQ} placeholder="Search player" />
          <div className="flat-card overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr><th>Player</th><th>M</th><th>Runs</th><th>HS</th><th>Avg</th><th>SR</th><th>50</th><th>100</th></tr>
              </thead>
              <tbody>
                {[...list].sort((a, b) => b.runs - a.runs).map((c) => (
                  <tr key={c.name}>
                    <td><PlayerLink name={c.name} /></td>
                    <td>{c.matches}</td>
                    <td><strong>{c.runs}</strong></td>
                    <td>{c.hs}{c.hsNotOut ? '*' : ''}</td>
                    <td>{num(c.avg)}</td>
                    <td>{num(c.sr, 1)}</td>
                    <td>{c.fifties}</td>
                    <td>{c.hundreds}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'Bowling' && (
        <>
          <SearchField value={q} onChange={setQ} placeholder="Search player" />
          <div className="flat-card overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr><th>Player</th><th>O</th><th>W</th><th>Best</th><th>Econ</th><th>Avg</th><th>Mdn</th></tr>
              </thead>
              <tbody>
                {[...list].filter((c) => c.bBalls > 0).sort((a, b) => b.wickets - a.wickets || a.econ - b.econ).map((c) => (
                  <tr key={c.name}>
                    <td><PlayerLink name={c.name} /></td>
                    <td>{oversLabel(c.bBalls)}</td>
                    <td><strong>{c.wickets}</strong></td>
                    <td>{c.bestW}/{c.bestR}</td>
                    <td>{econ(c.bRuns, c.bBalls)}</td>
                    <td>{c.wickets ? num(c.bowlAvg) : '—'}</td>
                    <td>{c.maidens}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {tab === 'Leaders' && <Leaders career={career} />}
      {tab === 'Head-to-head' && <H2H />}
    </>
  );
}

function Leaders({ career }: { career: Career[] }) {
  const boards: { title: string; pick: (c: Career) => number; unit: string; tone?: string }[] = [
    { title: 'Most runs', pick: (c) => c.runs, unit: 'runs' },
    { title: 'Most wickets', pick: (c) => c.wickets, unit: 'wkts', tone: 'blue' },
    { title: 'Most sixes', pick: (c) => c.sixes, unit: '6s' },
    { title: 'Most fours', pick: (c) => c.fours, unit: '4s', tone: 'blue' },
    { title: 'Most catches', pick: (c) => c.catches, unit: 'ct' },
    { title: 'MVP points', pick: (c) => c.mvp, unit: 'pts', tone: 'blue' },
    { title: 'Player of the match awards', pick: (c) => c.mvpAwards, unit: '' },
  ];
  return (
    <>
      {boards.map((b) => {
        const top = [...career].map((c) => ({ c, v: b.pick(c) })).filter((x) => x.v > 0).sort((x, y) => y.v - x.v).slice(0, 5);
        if (!top.length) return null;
        return (
          <div key={b.title} className="flat-card mb-4">
            <p className="font-extrabold text-sm mb-4">{b.title}</p>
            {top.map((x, i) => (
              <BarRow key={x.c.name} lead={<PlayerAvatar name={x.c.name} size={18} />} label={`${i + 1}. ${x.c.name}`} value={x.v} max={top[0]!.v} right={`${x.v} ${b.unit}`} tone={b.tone ?? ''} />
            ))}
          </div>
        );
      })}
    </>
  );
}

function H2H() {
  const { matches, teams, players } = useAppStore();
  const done = matches.filter((m) => m.cfg.status === 'completed');
  const teamNames = useMemo(() => teams.map((t) => t.name), [teams]);
  const [mode, setMode] = useState('Teams');
  const [x, setX] = useState<string | null>(null);
  const [y, setY] = useState<string | null>(null);
  const opts = mode === 'Teams' ? teamNames : players;
  const th = mode === 'Teams' && x && y && x !== y ? teamHeadToHead(done, x, y) : null;
  const ph = mode === 'Players' && x && y && x !== y ? playerHeadToHead(done, x, y) : null;
  return (
    <>
      <Segment items={['Teams', 'Players']} value={mode} onChange={(v) => { setMode(v); setX(null); setY(null); }} />
      <Label>First</Label>
      <PickList options={opts} value={x} onChange={setX} disabled={(n) => (n === y ? 'picked' : null)} />
      <Label>Second</Label>
      <PickList options={opts} value={y} onChange={setY} disabled={(n) => (n === x ? 'picked' : null)} />
      {th && (
        <div className="flat-card mt-6">
          {th.played === 0 ? (
            <p className="text-xs text-muted-foreground">They have not played each other yet.</p>
          ) : (
            <>
              <p className="text-center text-3xl font-extrabold">
                {th.winsX} <span className="text-muted-foreground text-lg">–</span> {th.winsY}
              </p>
              <p className="text-center text-[10px] text-muted-foreground mb-4">
                {th.played} played{th.ties ? ` · ${th.ties} tied/drawn` : ''} · runs {th.runsX} vs {th.runsY}
              </p>
              {th.history.map((h) => (
                <Link key={h.matchId} to="/match/$id" params={{ id: h.matchId }} className="block text-xs py-2 border-t border-border">
                  {h.text}
                </Link>
              ))}
            </>
          )}
        </div>
      )}
      {ph && (
        <div className="flat-card mt-6">
          {ph.played === 0 ? (
            <p className="text-xs text-muted-foreground">They have not played a match together yet.</p>
          ) : (
            <table className="data-table">
              <thead>
                <tr><th></th><th>{x}</th><th>{y}</th></tr>
              </thead>
              <tbody>
                <tr><td>Matches together</td><td colSpan={2} style={{ textAlign: 'center' }}>{ph.played}</td></tr>
                <tr><td>Runs</td><td>{ph.runsX}</td><td>{ph.runsY}</td></tr>
                <tr><td>Wickets</td><td>{ph.wicketsX}</td><td>{ph.wicketsY}</td></tr>
                <tr><td>Outscored the other</td><td>{ph.moreRunsX}</td><td>{ph.moreRunsY}</td></tr>
                <tr><td>Match wins</td><td>{ph.winsX}</td><td>{ph.winsY}</td></tr>
              </tbody>
            </table>
          )}
        </div>
      )}
      {mode === 'Teams' && !x && (
        <div className="mt-6">
          <p className="eyebrow mb-3">Team records</p>
          <div className="flat-card">
            <table className="data-table">
              <thead>
                <tr><th>Team</th><th>P</th><th>W</th><th>L</th><th>T</th></tr>
              </thead>
              <tbody>
                {teamRecords(done).sort((a, b) => b.won - a.won).map((r) => (
                  <tr key={r.team}><td className="font-bold text-[11px]">{r.team}</td><td>{r.played}</td><td>{r.won}</td><td>{r.lost}</td><td>{r.tied}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
