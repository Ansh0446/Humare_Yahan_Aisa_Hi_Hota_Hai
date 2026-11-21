import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { toast } from 'sonner';
import { ArrowRight, Plus, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { Empty, GullySheet, PageBar, Segment, Stepper } from '@/components/gully/shared';
import { Label } from '@/components/gully/pickers';
import { knockoutFixtures, leagueFixtures, type Tournament } from '@/lib/engine/tournament';

export const Route = createFileRoute('/tournaments/')({ component: Tournaments });

function Tournaments() {
  const st = useAppStore();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [format, setFormat] = useState('League');
  const [overs, setOvers] = useState(5);
  const [picked, setPicked] = useState<string[]>([]);
  const [extra, setExtra] = useState('');

  const allTeams = [...new Set([...st.teams.map((t) => t.name), ...picked])];
  const toggle = (t: string) => setPicked((p) => (p.includes(t) ? p.filter((x) => x !== t) : [...p, t]));
  const addTeam = () => {
    const n = extra.trim();
    if (!n) return;
    if (!st.teams.some((t) => t.name === n)) st.addTeam(n);
    if (!picked.includes(n)) setPicked([...picked, n]);
    setExtra('');
  };

  const create = () => {
    if (!name.trim()) return void toast.error('Name the tournament');
    const min = format === 'Knockout' ? 2 : 3;
    if (picked.length < min) return void toast.error(`Pick at least ${min} teams`);
    const t: Tournament = {
      id: `t${Date.now().toString(36)}`,
      name: name.trim(),
      format: format === 'Knockout' ? 'knockout' : 'league',
      teams: picked,
      overs,
      ptsWin: st.settings.ptsWin,
      ptsTie: st.settings.ptsTie,
      fixtures: format === 'Knockout' ? knockoutFixtures(picked) : leagueFixtures(picked),
      createdAt: Date.now(),
    };
    st.addTournament(t);
    setOpen(false);
    void nav({ to: '/tournaments/$id', params: { id: t.id } });
  };

  return (
    <>
      <PageBar
        title="Tournaments"
        back="/more"
        right={
          <Button variant="ghost" size="icon" aria-label="New tournament" onClick={() => setOpen(true)}>
            <Plus />
          </Button>
        }
      />
      {st.tournaments.length === 0 ? (
        <Empty title="No tournaments" text="Run a league or knockout with a points table and net run rate." action={<Button variant="brand" className="mt-5" onClick={() => setOpen(true)}>Create tournament</Button>} />
      ) : (
        <div className="space-y-3">
          {st.tournaments.map((t) => (
            <Link key={t.id} to="/tournaments/$id" params={{ id: t.id }} className="tournament-card">
              <span className="tournament-icon">
                <Trophy />
              </span>
              <span className="min-w-0">
                <strong className="block text-sm truncate">{t.name}</strong>
                <small className="text-[10px] text-muted-foreground">
                  {t.format === 'league' ? 'League' : 'Knockout'} · {t.teams.length} teams · {t.overs} overs
                </small>
              </span>
              <ArrowRight size={16} />
            </Link>
          ))}
        </div>
      )}

      <GullySheet open={open} onClose={() => setOpen(false)} title="New tournament">
        <input className="field" placeholder="Tournament name" value={name} onChange={(e) => setName(e.target.value)} />
        <Segment items={['League', 'Knockout']} value={format} onChange={setFormat} />
        <div className="flex items-center justify-between">
          <span className="text-sm font-bold">Overs per match</span>
          <Stepper value={overs} onChange={setOvers} min={1} max={50} />
        </div>
        <Label>Teams ({picked.length})</Label>
        <div className="chip-row">
          {allTeams.map((t) => (
            <Button key={t} variant="chip" data-active={picked.includes(t)} onClick={() => toggle(t)}>
              {t}
            </Button>
          ))}
        </div>
        <div className="flex gap-2 mt-3">
          <input className="field" placeholder="Add a team" value={extra} onChange={(e) => setExtra(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && addTeam()} />
          <Button variant="secondary" onClick={addTeam}>
            Add
          </Button>
        </div>
        <Button variant="brand" size="touch" className="w-full mt-6" onClick={create}>
          Create & generate fixtures
        </Button>
      </GullySheet>
    </>
  );
}
