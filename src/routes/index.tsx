import { createFileRoute, Link } from '@tanstack/react-router';
import { useMemo } from 'react';
import { ArrowRight, Hand, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAppStore } from '@/lib/store';
import { matchView } from '@/lib/hooks';
import { Empty, MatchCard, Section } from '@/components/gully/shared';
import { pointsTable } from '@/lib/engine/tournament';

export const Route = createFileRoute('/')({ component: Home });

function MiniGames() {
  return (
    <>
      <Section title="Mini games" />
      <Link to="/games/hand-cricket" className="tournament-card">
        <span className="tournament-icon">
          <Hand />
        </span>
        <span className="min-w-0">
          <strong className="block text-sm truncate">Hand Cricket (odd even)</strong>
          <small className="text-[10px] text-muted-foreground">Vs computer · Normal and Multiply modes</small>
        </span>
        <ArrowRight size={16} />
      </Link>
    </>
  );
}

function Home() {
  const matches = useAppStore((s) => s.matches);
  const tournaments = useAppStore((s) => s.tournaments);
  const userName = useAppStore((s) => s.settings.userName);

  const views = useMemo(() => matches.map(matchView), [matches]);
  const done = views.filter((v) => !v.live);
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
          text="Set up two teams and start scoring."
          action={
            <div className="flex flex-col gap-3 mt-5 items-center">
              <Button asChild variant="brand">
                <Link to="/new-match">
                  New match <ArrowRight />
                </Link>
              </Button>
            </div>
          }
        />
        <MiniGames />
      </>
    );
  }

  return (
    <>
      <div className="page-heading">
        <p className="eyebrow">{userName ? `Hi ${userName}` : 'Welcome back'}</p>
        <h1>Ready for gully?</h1>
      </div>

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

      <MiniGames />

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
