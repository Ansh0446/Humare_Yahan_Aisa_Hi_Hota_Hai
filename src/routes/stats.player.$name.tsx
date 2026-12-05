import { createFileRoute } from '@tanstack/react-router';
import { useMemo } from 'react';
import { Link } from '@tanstack/react-router';
import { useAppStore } from '@/lib/store';
import { econ, num } from '@/lib/hooks';
import { Empty, PageBar } from '@/components/gully/shared';
import { buildCareer } from '@/lib/engine/stats';
import { oversLabel } from '@/lib/engine/innings';
import { PhotoButton } from '@/components/gully/avatar';

export const Route = createFileRoute('/stats/player/$name')({ component: Player });

function Cell({ v, l }: { v: string | number; l: string }) {
  return (
    <div className="text-center">
      <strong className="block text-lg">{v}</strong>
      <span className="text-[9px] text-muted-foreground">{l}</span>
    </div>
  );
}

function Player() {
  const { name } = Route.useParams();
  const matches = useAppStore((s) => s.matches);
  const c = useMemo(() => buildCareer(matches.filter((m) => m.cfg.status === 'completed'))[name], [matches, name]);
  if (!c) return <><PageBar title={name} back="/stats" /><Empty title="No stats for this player" text="They haven't played a finished match yet." /></>;
  return (
    <>
      <PageBar title={name} back="/stats" />
      <div className="flex flex-col items-center gap-2 mb-5">
        <PhotoButton name={name} size={88} />
        <p className="text-[10px] text-muted-foreground">Tap the picture to change the photo</p>
      </div>
      <div className="flat-card">
        <p className="eyebrow mb-3">Batting · {c.matches} matches</p>
        <div className="grid grid-cols-4 gap-2">
          <Cell v={c.runs} l="Runs" />
          <Cell v={`${c.hs}${c.hsNotOut ? '*' : ''}`} l="High score" />
          <Cell v={num(c.avg)} l="Average" />
          <Cell v={num(c.sr, 1)} l="Strike rate" />
          <Cell v={c.fours} l="Fours" />
          <Cell v={c.sixes} l="Sixes" />
          <Cell v={`${c.fifties}/${c.hundreds}`} l="50s / 100s" />
          <Cell v={c.ducks} l="Ducks" />
        </div>
      </div>
      <div className="flat-card mt-3">
        <p className="eyebrow mb-3">Bowling & fielding</p>
        <div className="grid grid-cols-4 gap-2">
          <Cell v={oversLabel(c.bBalls)} l="Overs" />
          <Cell v={c.wickets} l="Wickets" />
          <Cell v={c.bBalls ? `${c.bestW}/${c.bestR}` : '—'} l="Best" />
          <Cell v={econ(c.bRuns, c.bBalls)} l="Economy" />
          <Cell v={c.maidens} l="Maidens" />
          <Cell v={c.catches} l="Catches" />
          <Cell v={c.runouts} l="Run outs" />
          <Cell v={c.stumpings} l="Stumpings" />
        </div>
      </div>
      <div className="flat-card mt-3">
        <p className="eyebrow mb-3">MVP</p>
        <div className="grid grid-cols-2 gap-2">
          <Cell v={c.mvp} l="Total points" />
          <Cell v={c.mvpAwards} l="Player of match" />
        </div>
      </div>
      {c.form.length > 0 && (
        <div className="flat-card mt-3">
          <p className="eyebrow mb-3">Recent form</p>
          <div className="flex gap-2 flex-wrap">
            {c.form.slice(-10).map((f) => (
              <Link key={f.matchId} to="/match/$id" params={{ id: f.matchId }} className="ball-chip" style={{ minWidth: 40 }}>
                {f.runs}{f.out ? '' : '*'}
              </Link>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
