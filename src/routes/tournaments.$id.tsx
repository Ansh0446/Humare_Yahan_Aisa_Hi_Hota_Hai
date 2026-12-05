import { createFileRoute, Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { useNavigate } from '@tanstack/react-router';
import { BarRow, ConfirmSheet, Empty, PageBar, Segment } from '@/components/gully/shared';
import { PlayerAvatar } from '@/components/gully/avatar';
import { pointsTable, resolveFixtures, tournamentLeaders } from '@/lib/engine/tournament';

export const Route = createFileRoute('/tournaments/$id')({ component: TournamentPage });

function TournamentPage() {
  const { id } = Route.useParams();
  const nav = useNavigate();
  const { tournaments, matches, removeTournament } = useAppStore();
  const t = tournaments.find((x) => x.id === id);
  const [tab, setTab] = useState('Fixtures');
  const [del, setDel] = useState(false);
  const fixtures = useMemo(() => (t ? resolveFixtures(t, matches) : []), [t, matches]);
  const table = useMemo(() => (t ? pointsTable(t, matches) : []), [t, matches]);
  const leaders = useMemo(() => (t ? tournamentLeaders(t, matches) : { runs: [], wickets: [] }), [t, matches]);
  if (!t) return <><PageBar title="Tournament" back="/tournaments" /><Empty title="Tournament not found" /></>;

  const rounds = [...new Set(fixtures.map((f) => f.round))];

  return (
    <>
      <PageBar
        title={t.name}
        back="/tournaments"
        right={
          <Button variant="ghost" size="icon" aria-label="Delete tournament" onClick={() => setDel(true)}>
            <Trash2 />
          </Button>
        }
      />
      <Segment items={['Fixtures', 'Points', 'Leaders']} value={tab} onChange={setTab} />

      {tab === 'Fixtures' &&
        rounds.map((r) => (
          <div key={r} className="mb-5">
            <p className="eyebrow mb-2">{fixtures.find((f) => f.round === r)?.label.split(' · ')[0] ?? `Round ${r}`}</p>
            <div className="flat-card">
              {fixtures
                .filter((f) => f.round === r)
                .map((f) => {
                  const live = f.record && f.record.cfg.status === 'live';
                  return (
                    <div key={f.id} className="list-row" style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}>
                      <div className="min-w-0">
                        <p className="truncate">
                          {f.teamA ?? 'TBD'} vs {f.teamB ?? 'TBD'}
                        </p>
                        <small>{f.bye ? 'Bye' : f.played ? (f.winner ? `${f.winner} won` : 'Tied / no result') : live ? 'In progress' : 'Not played'}</small>
                      </div>
                      {f.bye ? null : f.record ? (
                        <Button asChild variant="secondary" size="sm">
                          <Link to={live ? '/live/$id' : '/match/$id'} params={{ id: f.record.cfg.id }}>
                            {live ? 'Resume' : 'View'}
                          </Link>
                        </Button>
                      ) : f.teamA && f.teamB ? (
                        <Button asChild variant="brand" size="sm">
                          <Link to="/new-match" search={{ t: t.id, f: f.id }}>
                            Play
                          </Link>
                        </Button>
                      ) : null}
                    </div>
                  );
                })}
            </div>
          </div>
        ))}

      {tab === 'Points' && (
        <div className="flat-card overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr><th>Team</th><th>P</th><th>W</th><th>L</th><th>T</th><th>Pts</th><th>NRR</th></tr>
            </thead>
            <tbody>
              {table.map((r, i) => (
                <tr key={r.team}>
                  <td className="font-bold text-[11px]">{i + 1}. {r.team}</td>
                  <td>{r.p}</td><td>{r.w}</td><td>{r.l}</td><td>{r.t}</td>
                  <td><strong>{r.pts}</strong></td>
                  <td>{r.nrr >= 0 ? '+' : ''}{r.nrr.toFixed(3)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-[10px] text-muted-foreground mt-3">Win {t.ptsWin} pts, tie / no result {t.ptsTie}. Ties on points are split by net run rate.</p>
        </div>
      )}

      {tab === 'Leaders' && (
        <>
          {[
            { title: 'Most runs', list: leaders.runs, tone: '' },
            { title: 'Most wickets', list: leaders.wickets, tone: 'blue' },
          ].map((b) => (
            <div key={b.title} className="flat-card mb-4">
              <p className="font-extrabold text-sm mb-4">{b.title}</p>
              {b.list.slice(0, 5).map((x, i) => (
                <BarRow key={x.name} lead={<PlayerAvatar name={x.name} size={18} />} label={`${i + 1}. ${x.name}`} value={x.value} max={b.list[0]!.value} right={x.value} tone={b.tone} />
              ))}
              {!b.list.length && <p className="text-xs text-muted-foreground">Nothing yet.</p>}
            </div>
          ))}
        </>
      )}

      <ConfirmSheet
        open={del}
        onClose={() => setDel(false)}
        title="Delete tournament?"
        text="Fixtures and the points table go away. Matches already played stay in your history."
        confirmLabel="Delete"
        onConfirm={() => {
          removeTournament(t.id);
          void nav({ to: '/tournaments' });
        }}
      />
    </>
  );
}
