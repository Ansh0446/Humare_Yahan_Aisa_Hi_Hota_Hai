import { createFileRoute, Link } from '@tanstack/react-router';
import { useMemo } from 'react';
import { ArrowRight, Flame, Target, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { matchView } from '@/lib/hooks';
import { buildDemo } from '@/lib/demo';
import { Empty, MatchCard, Section } from '@/components/gully/shared';
import { buildCareer } from '@/lib/engine/stats';
import { pointsTable } from '@/lib/engine/tournament';

export const Route = createFileRoute('/')({ component: Home });

function Home() {
  const matches = useAppStore((s) => s.matches);
  const tournaments = useAppStore((s) => s.tournaments);
  const userName = useAppStore((s) => s.settings.userName);
  const replaceAll = useAppStore((s) => s.mergeIn);

  const views = useMemo(() => matches.map(matchView), [matches]);
  const live = views.filter((v) => v.live);
  const done = views.filter((v) => !v.live);
  const career = useMemo(() => Object.values(buildCareer(matches)), [matches]);
  const topRuns = [...career].sort((a, b) => b.runs - a.runs)[0];
  const topWkts = [...career].sort((a, b) => b.wickets - a.wickets)[0];
  const t = tournaments[0];
  const leader = t ? pointsTable(t, matches)[0] : undefined;

  if (!matches.length) {
    return (
      <>
        <div className="page-heading">
          <p className="eyebrow">{userName ? `Hi ${userName}` : 'Ready for gully?'}</p>
          <h1>No matches yet</h1>
        </div>
        <Empty
          title="Start your first match"
          text="Set up two teams and begin scoring, or load sample data to look around."
          action={
            <div className="flex flex-col gap-3 mt-5 items-center">
              <Button asChild variant="brand">
                <Link to="/new-match">
                  New match <ArrowRight />
                </Link>
              </Button>
              <Button variant="secondary" onClick={() => replaceAll(buildDemo())}>
                Load demo data
              </Button>
            </div>
          }
        />
      </>
    );
  }

  return (
    <>
      <div className="page-heading">
        <p className="eyebrow">{userName ? `Hi ${userName}` : 'Welcome back'}</p>
        <h1>Ready for gully?</h1>
      </div>

      {live.map((v) => (
        <Link key={v.rec.cfg.id} to="/live/$id" params={{ id: v.rec.cfg.id }} className="live-card mb-3">
          <div className="flex justify-between mb-4">
            <span className="live-badge">LIVE</span>
            <span className="text-[10px] text-muted-foreground">{v.rec.cfg.overs} overs</span>
          </div>
          <p className="text-xs font-bold mb-1">
            {v.rec.cfg.teamA} vs {v.rec.cfg.teamB}
          </p>
          <p className="score-number">{v.ms.current ? `${v.ms.current.runs}/${v.ms.current.wickets}` : '—'}</p>
          <p className="text-[11px] text-muted-foreground mt-1">{v.summary}</p>
          <span className="resume-button inline-flex items-center justify-center font-bold">Resume scoring</span>
        </Link>
      ))}

      <div className="start-card mt-3" style={{ background: 'linear-gradient(135deg, oklch(.25 .06 255), oklch(.32 .1 160))' }}>
        <p className="eyebrow">Next match</p>
        <h2>Start a new match</h2>
        <p>Toss, openers, rules. Under a minute.</p>
        <Button asChild variant="brand" className="start-button">
          <Link to="/new-match">
            New match <ArrowRight />
          </Link>
        </Button>
      </div>

      {done.length > 0 && (
        <>
          <Section title="Recent matches" to="/matches" />
          <div className="matches-carousel">
            {done.slice(0, 6).map((v) => (
              <MatchCard key={v.rec.cfg.id} view={v} small />
            ))}
          </div>
        </>
      )}

      <Section title="Overall" to="/stats" />
      <div className="stats-strip">
        <div>
          <Target className="text-emerald" />
          <strong>{done.length}</strong>
          <span>Matches</span>
        </div>
        <div>
          <Flame className="text-amber" />
          <strong>{topRuns?.runs ?? 0}</strong>
          <span className="block truncate px-1">{topRuns ? `Runs · ${topRuns.name.split(' ')[0]}` : 'Top runs'}</span>
        </div>
        <div>
          <Trophy className="text-blue" />
          <strong>{topWkts?.wickets ?? 0}</strong>
          <span className="block truncate px-1">{topWkts ? `Wkts · ${topWkts.name.split(' ')[0]}` : 'Top wickets'}</span>
        </div>
      </div>

      {t && (
        <>
          <Section title="Tournament" to="/tournaments" />
          <Link to="/tournaments/$id" params={{ id: t.id }} className="tournament-card">
            <span className="tournament-icon">
              <Trophy />
            </span>
            <span className="min-w-0">
              <strong className="block text-sm truncate">{t.name}</strong>
              <small className="text-[10px] text-muted-foreground">{leader ? `${leader.team} leads · ${leader.pts} pts` : `${t.teams.length} teams`}</small>
            </span>
            <ArrowRight size={16} />
          </Link>
        </>
      )}
    </>
  );
}
